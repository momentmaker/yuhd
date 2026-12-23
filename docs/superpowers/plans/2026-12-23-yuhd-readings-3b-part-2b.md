# yuhd phase 3b, part 2b: your own key, the path — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The own-key path on `/reading`, as the approved comps draw it: the second section of the menu's foot and its Ember rule; the providers, the key, Remember on this device and the models; a reading streaming into the book with its tally and Stop; stopped early, cut short, broken or refused, each with what to do; Connect OpenRouter there and back; another tab's Forget everything calling a reply off; and the whole path end to end against stand-in providers.

**Architecture:** Plan 2a's `lib/reading/own-key/` does the talking (adapters, `streamReply`, problems, presets, models, keys, the sign-in). This plan adds a pure writing state beside it (`writing.ts`) and the own-key record and choice, then three components (`WritingBook`, `OwnKey`, and a second path in `Menu`) and the page's wiring in `ReadingPage`, which takes `keys`, `fetch` and `search` so component tests drive the whole path with stand-in providers streaming real `ReadableStream`s. The e2e tests run the built site under its real headers with Playwright's routes answering for the providers.

**Tech Stack:** Astro 7.5.2, Svelte 5.61.1 (runes, snippets), TypeScript 6.0.3, Vitest 5.1.2 (node and browser projects, Chromium and WebKit), Playwright 1.66.0 with `@axe-core/playwright`, `idb` 8.0.4, the Fetch and Streams APIs.

**Spec:** `docs/superpowers/specs/2026-12-21-yuhd-readings-3b-design.md` (binding): §7 (your own key), §2.3 step 5 (the own-key data flow), §6.1 (the record's source and stopped-early flag), §8.2 (stand-in providers for both adapters). The approved comps are `docs/design/3b-own-key/` (README decisions 1 to 11, approved 2026-12-23 at `ab22136`): this plan builds decisions 1 to 10; decision 11 (follow-ups) is plan 2c's.

**Builds on:** plan 2a, merged and pushed at `2bd4503` (its ledger `.superpowers/sdd/2026-12-22-yuhd-readings-3b-part-2a/progress.md` holds its hand-off).

**Part 2 in two plans more (ruling, 2026-12-23):** what Part 2 has left is about as much as plans 1b, 1c and 1d together, so it is split. **This plan (2b)** is the path. **Plan 2c**, written after this one: follow-ups as the book's last page "Your questions" and in the keepsake (comps decision 11), Part 1's deferred minor 6, the maintainer's per-provider checklist (spec §8.2), the docs (PRODUCT.md, README, DESIGN.md), the design finish review and the motion review, and the Impeccable design sidecar refreshed with `document`. Part 2 ships, pushed, when plan 2c is done, not before (spec §1: each part goes live when it is done).

**Checked before handoff:** every task's code was built in a scratch copy of `main` at `2bd4503`, one commit per task, each commit linted, type-checked and its own tests run (the counts are in each task's last run step). On the final tree:
- `pnpm lint` clean; `pnpm --filter @yuhd/web check` 0 errors and 0 warnings (872 files);
- `pnpm --filter @yuhd/web test`: 2,080 tests and the speed test (plan 2a ended at 1,997);
- `pnpm --filter @yuhd/web build`, then the full Playwright suite: 228 passed, 51 skipped by project;
- the engine untouched.

Found while building, and settled in the tasks that own them:
- The class guard (plan 2a's Task 11) caught three new class names that `global.css` already styles: `.coming`, `.foot` and `.actions` (Tasks 3 and 4).
- Svelte warns when a prop is read once for a state's first value; `untrack` says it is meant (Task 4).
- `getByLabelText` in Vitest's browser mode matches the label exactly, so a link inside a `<label>` changes its name; the key's link sits beside its label (Task 4).
- Biome reads a test helper named `before` as a duplicate test hook (Task 5).
- Node 26 has a `sessionStorage`, so "no storage" is passed as `null` (Task 7).
- Playwright's WebKit sends a request that needs a CORS preflight past `page.route`, to the real provider: an unskipped run asked api.anthropic.com's and openrouter.ai's models lists with a made-up key. The own-key e2e skips WebKit; the component tests cover it (Task 8).

## Global Constraints

- The prompt is "what the own-key path sends as a single user message with no system prompt" (spec §4).
- "Data note: 'Your browser sends the prompt straight to <provider>. yuhd's server never sees your key or your chart.'" (§7); the approved comps word a local server's (decision 2).
- "Keys: held in memory by default; 'Remember on this device' is opt-in ... with a warning that anyone using this browser can use it, and that any script running on the site could read it. The only script not served by yuhd.com is the maintainer's own Umami; 'Forget everything' clears them" (§7).
- "Streaming: the reading appears as it is written, and complete tags are checked as they arrive. 'Stop' ends it; a stopped reading can be kept, marked 'stopped early'" (§7).
- "Errors in plain words" (§7), the words of plan 2a's `problems.ts`.
- The One Ember Rule (DESIGN.md): one Ember per view, on its likeliest action (comps decision 5).
- Never insert HTML: no `{@html}`, `innerHTML`, `outerHTML` or `insertAdjacentHTML` outside tests; no `setAttribute('style'` (the site's policy blocks it).
- No class a component sets may be one `global.css` styles, but `brand`, `visually-hidden` and `go` (the class guard).
- Fixtures use only made-up people or people who have died; no real key or account in any test.
- American English in code, comments, copy and commit messages; no linter warnings; Biome's formatting.
- Commit messages carry no backticks, double quotes or `$`, and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Ports: e2e on 4417 (its config), Lighthouse on 4419, ad-hoc previews on 4420; never 3000 or 4321.

## Review Focus

1. **Stop at any moment**: before the provider answers, or while the words arrive. A person expects the reading to end as stopped, its words kept when there are any and nothing said when there are none. Pinned in Task 6 (mid-stream) and Task 8 (before the answer).
2. **A stream that breaks after its first words** (Anthropic overloaded, a lost connection): a person expects the words kept, the reason said, and the choice to write it again or keep what came. Pinned in Task 6.
3. **A refusal before a word** (a rejected key, no credit): a person expects to be back on the menu with the problem in plain words under Write my reading, and nothing kept. Pinned in Tasks 6 and 8.
4. **Another tab forgetting everything while a reading is written**: a person expects the reply called off and this tab gone home, nothing kept. Pinned in Task 6.
5. **An OpenRouter return this tab never started** (another tab, a forged link, a reload after the tab's storage went): a person expects nothing sent and a plain line to connect again. Pinned in Task 7.

## Files

```
apps/web/src/lib/reading/own-key/writing.ts            a reading as it is written (Tasks 1, 6)
apps/web/src/lib/reading/own-key/choice.ts             the provider and model last chosen (Task 2)
apps/web/src/lib/reading/session.ts                    ownKeyRecord (Task 2)
apps/web/src/lib/storage/profiles.ts                   Settings.ownKey (Task 2)
apps/web/src/components/reading/WritingBook.svelte    the book as it is written (Task 3)
apps/web/src/components/reading/Prose.svelte          the writing point (Task 3)
apps/web/src/components/reading/Contents.svelte       the pages still to be written (Task 3)
apps/web/src/components/reading/OwnKey.svelte         the own-key section (Task 4)
apps/web/src/components/reading/Menu.svelte           the second path (Task 5)
apps/web/src/components/reading/ReadingPage.svelte    writing with the key; Connect OpenRouter (Tasks 6, 7)
apps/web/src/lib/reading/own-key/openrouter.ts        Remember across the sign-in's trip (Task 7)
apps/web/e2e/own-key.spec.ts                          the path end to end (Task 8)
```

---


### Task 1: A reading as it is written

The book fills as the reading is written, its marks lighting as their tags complete, and "a half-written tag shows nothing until it closes" (own-key comps decision 8). `writing.ts` holds that as pure state: `written` folds each part of a reply (Task 6 of plan 2a's `ReplyPart`) into the words so far and how the reply ended or what went wrong, taking nothing after either; `shownText` drops a tag still being written at the end; `writingTally` counts the words so far and checks the whole tags against the chart's IDs, for the foot; `plannedPages` names the pages the request asked for, as the menu words them (the core, each question chosen, the visitor's own), so the contents can list those not yet begun.

**Files:**
- Create: `apps/web/src/lib/reading/own-key/writing.ts`
- Test: `apps/web/src/lib/reading/own-key/writing.test.ts`

**Interfaces:**
- Consumes: `EndReason`, `ReplyPart` (plan 2a's `adapter.ts`); `Problem` (`problems.ts`); `checkCitations`, `countCitations`, `CitationCount` (`lib/reading/citations.ts`); `ReadingRequest`, `ticksFor` (`lib/reading/menu.ts`).
- Produces: `Writing` (`text`, `ended: EndReason | null`, `problem: Problem | null`), `NOT_YET`, `written(state, part)`, `shownText(text)`, `writingTally(text, ids): { words, count }`, `plannedPages(request): string[]` in `lib/reading/own-key/writing.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/own-key/writing.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { ReplyPart } from './adapter.ts';
import { NOT_YET, plannedPages, shownText, writingTally, written } from './writing.ts';

const replay = (parts: readonly ReplyPart[]) => parts.reduce(written, NOT_YET);

describe('written', () => {
  it("gathers a reply's words in order, still writing until it ends", () => {
    const state = replay([
      { kind: 'text', text: 'The Moon ' },
      { kind: 'text', text: 'in Cancer' },
    ]);
    expect(state).toEqual({ text: 'The Moon in Cancer', ended: null, problem: null });
  });

  it('keeps how it ended, and reads nothing after the end', () => {
    const state = replay([
      { kind: 'text', text: 'Done.' },
      { kind: 'end', reason: 'stopped' },
      { kind: 'text', text: ' never' },
    ]);
    expect(state).toEqual({ text: 'Done.', ended: 'stopped', problem: null });
  });

  it('keeps the words that came before a problem, and the problem', () => {
    const problem = { kind: 'unavailable', said: 'Overloaded' } as const;
    const state = replay([
      { kind: 'text', text: 'Half' },
      { kind: 'problem', problem },
    ]);
    expect(state).toEqual({ text: 'Half', ended: null, problem });
  });
});

describe('shownText', () => {
  it('leaves out a tag still being written, so a mark appears only once its tag is whole', () => {
    expect([shownText('The Moon ⟦jy:moon:si'), shownText('The Moon ⟦jy:moon:sign:cancer⟧.')]).toEqual([
      'The Moon ',
      'The Moon ⟦jy:moon:sign:cancer⟧.',
    ]);
  });
});

describe('writingTally', () => {
  it("counts the reading's words so far and checks its whole tags against the chart's IDs", () => {
    const ids = new Set(['jy:moon:sign:cancer']);
    expect(writingTally('You feel deeply ⟦jy:moon:sign:cancer⟧ and ⟦jy:sun:sign:leo⟧ act ⟦jy:mars:', ids)).toEqual({
      words: 5,
      count: { total: 2, found: 1, notInChart: 1, malformed: 0 },
    });
  });
});

describe('plannedPages', () => {
  it('names the pages the request asks for: the core, each question chosen, and the visitor’s own', () => {
    const request = { ticks: ['gifts', 'year'], voice: 'gentle', question: 'Why now?', child: false } as const;
    expect(plannedPages({ ...request, ticks: [...request.ticks] })).toEqual([
      'The core',
      'Your gifts',
      'The year ahead',
      'Your question',
    ]);
  });

  it("words a child's pages as the menu does, about them", () => {
    expect(plannedPages({ ticks: ['gifts'], voice: 'gentle', question: '', child: true })).toEqual([
      'The core',
      'Their gifts',
    ]);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/writing.test.ts`
Expected: FAIL: "Cannot find module './writing.ts'".

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/own-key/writing.ts`:

```ts
import { type CitationCount, checkCitations, countCitations } from '../citations.ts';
import { type ReadingRequest, ticksFor } from '../menu.ts';
import type { EndReason, ReplyPart } from './adapter.ts';
import type { Problem } from './problems.ts';

/** A reading as it is written with the visitor's key: its words so far, and how it ended or what went wrong. */
export type Writing = { text: string; ended: EndReason | null; problem: Problem | null };

export const NOT_YET: Writing = { text: '', ended: null, problem: null };

/** The writing after one more part of the reply; a reply that has ended or failed takes no more. */
export function written(state: Writing, part: ReplyPart): Writing {
  if (state.ended !== null || state.problem !== null) return state;
  if (part.kind === 'text') return { ...state, text: state.text + part.text };
  if (part.kind === 'end') return { ...state, ended: part.reason };
  return { ...state, problem: part.problem };
}

/** The words to show so far: a tag still being written is left out, so its mark appears whole (comps decision 8). */
export function shownText(text: string): string {
  return text.replace(/⟦[^⟦⟧]*$/, '');
}

/** The foot's tally while it writes: the words so far, and its whole tags checked against the chart (spec §7). */
export function writingTally(text: string, ids: ReadonlySet<string>): { words: number; count: CitationCount } {
  const shown = shownText(text);
  const words = shown
    .replace(/⟦[^⟦⟧]*⟧/g, ' ')
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  return { words, count: countCitations(checkCitations(shown, ids)) };
}

/** The pages a request asks for, worded as its menu words them: the core, each question chosen, the visitor's own. */
export function plannedPages(request: ReadingRequest): string[] {
  const menu = ticksFor(request.child);
  return [
    'The core',
    ...request.ticks.flatMap((id) => menu.filter((tick) => tick.id === id).map((tick) => tick.label)),
    ...(request.question.trim() ? ['Your question'] : []),
  ];
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/writing.test.ts`
Expected: PASS. (7 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/lib/reading/own-key/writing.test.ts apps/web/src/lib/reading/own-key/writing.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/own-key/writing.test.ts apps/web/src/lib/reading/own-key/writing.ts
git commit -m "feat(web): a reading as it is written with the visitor's key" -m "A pure state of the words so far and how the reply ended or failed, the words to show with a half-written tag left out, the foot's running tally checked against the chart, and the pages the request asked for, for the contents to show coming." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 2: The own-key record, and the choice it was made with

A reading written with the visitor's key is "checked as it arrives and saved as kept" (spec §2.3 step 5), with "the source (copy, own key or free, with provider and model)" and, "for own-key readings stopped early, a flag that says so" (§6.1). `ownKeyRecord` builds it as a copied prompt's record is built (`waitingRecord`: the prompt's date, its timing, its IDs, the conventions), kept, with its source and `stoppedEarly`. The provider and model last chosen are kept in the device's settings (`ownKey`), so a later visit starts from them (comps decision 5); `ownKeyChoice` reads one back, and reads as none a provider the presets no longer have.

**Files:**
- Create: `apps/web/src/lib/reading/own-key/choice.ts`
- Modify: `apps/web/src/lib/reading/session.ts`
- Modify: `apps/web/src/lib/storage/profiles.ts`
- Test: `apps/web/src/lib/reading/own-key/choice.test.ts`, `apps/web/src/lib/reading/session.test.ts`

**Interfaces:**
- Consumes: `PromptMade`, `waitingRecord` (`lib/reading/session.ts`); `presetById` (plan 2a's `presets.ts`); `Settings` (`lib/storage/profiles.ts`).
- Produces: `ownKeyRecord(made, request, prompt, text, source, { stoppedEarly, now }): ReadingRecord` in `lib/reading/session.ts`; `OwnKeyChoice` (`preset`, `model`), `ownKeyChoice(value: unknown): OwnKeyChoice | null` in `lib/reading/own-key/choice.ts`; `Settings.ownKey: OwnKeyChoice`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/own-key/choice.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { ownKeyChoice } from './choice.ts';

describe('ownKeyChoice', () => {
  it('reads back the provider and model last chosen', () => {
    expect(ownKeyChoice({ preset: 'anthropic', model: 'claude-opus-5-5' })).toEqual({
      preset: 'anthropic',
      model: 'claude-opus-5-5',
    });
  });

  it('reads as none a provider the presets no longer have, a missing model, or anything else', () => {
    expect([
      ownKeyChoice({ preset: 'elsewhere', model: 'm' }),
      ownKeyChoice({ preset: 'anthropic', model: '' }),
      ownKeyChoice({ preset: 'anthropic' }),
      ownKeyChoice('anthropic'),
      ownKeyChoice(undefined),
    ]).toEqual([null, null, null, null, null]);
  });
});
```

`apps/web/src/lib/reading/session.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/session.test.ts b/apps/web/src/lib/reading/session.test.ts
index 848b4b5..30e734f 100644
--- a/apps/web/src/lib/reading/session.test.ts
+++ b/apps/web/src/lib/reading/session.test.ts
@@ -10,6 +10,7 @@ import {
   citationSummary,
   conventionsInUse,
   earlierLines,
+  ownKeyRecord,
   PASTE_MAX,
   type PromptMade,
   pastedRecord,
@@ -169,3 +170,40 @@ describe('earlierLines', () => {
     ]);
   });
 });
+
+describe('ownKeyRecord', () => {
+  const source = { path: 'own-key', provider: 'anthropic', model: 'claude-opus-5-5' } as const;
+  const finished = new Date('2026-12-18T10:02:00.000Z');
+
+  it("keeps a reading written with the visitor's key, with its prompt, its IDs and what wrote it (spec §6.1)", () => {
+    const record = ownKeyRecord(MADE, REQUEST, 'the prompt', '# A reading', source, {
+      stoppedEarly: false,
+      now: finished,
+    });
+    expect([
+      record.state,
+      record.keptAt,
+      record.prompt,
+      record.text,
+      record.source,
+      record.ids,
+      record.stoppedEarly,
+      record.request,
+    ]).toEqual(['kept', '2026-12-18T10:02:00.000Z', 'the prompt', '# A reading', source, MADE.ids, false, REQUEST]);
+  });
+
+  it('marks a reading stopped early as so, keeping what came', () => {
+    const record = ownKeyRecord(MADE, REQUEST, 'the prompt', '# Half', source, { stoppedEarly: true, now: finished });
+    expect([record.text, record.stoppedEarly]).toEqual(['# Half', true]);
+  });
+
+  it('dates it from when the prompt was made, and its timing as of then, as a copied prompt is', () => {
+    const record = ownKeyRecord(MADE, REQUEST, 'the prompt', 'text', source, { stoppedEarly: false, now: finished });
+    expect([record.createdAt, record.promptDate, record.asOfUtc, record.promptVersion]).toEqual([
+      NOW.toISOString(),
+      '2026-12-18',
+      TIMING.asOfUtc,
+      PROMPT_VERSION,
+    ]);
+  });
+});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/session.test.ts src/lib/reading/own-key/choice.test.ts`
Expected: FAIL: "Cannot find module './choice.ts'", and `ownKeyRecord is not a function`.

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/own-key/choice.ts`:

```ts
import { presetById } from './presets.ts';

/** The provider and model last chosen on this device, kept in its settings so the next visit starts from them. */
export type OwnKeyChoice = { preset: string; model: string };

/** A kept choice read back: none when the presets no longer have its provider, or it is anything but a choice. */
export function ownKeyChoice(value: unknown): OwnKeyChoice | null {
  if (typeof value !== 'object' || value === null) return null;
  const { preset, model } = value as Record<string, unknown>;
  if (typeof preset !== 'string' || !presetById(preset)) return null;
  return typeof model === 'string' && model !== '' ? { preset, model } : null;
}
```

`apps/web/src/lib/reading/session.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/session.ts b/apps/web/src/lib/reading/session.ts
index ad12dd2..be1fd48 100644
--- a/apps/web/src/lib/reading/session.ts
+++ b/apps/web/src/lib/reading/session.ts
@@ -59,6 +59,28 @@ export function waitingRecord(made: PromptMade, request: ReadingRequest, prompt:
   };
 }
 
+/**
+ * A reading written with the visitor's own key, kept when its stream ends (spec §2.3 step 5): made and checked like a
+ * copied prompt, with what wrote it, and marked when it was stopped early (spec §7).
+ */
+export function ownKeyRecord(
+  made: PromptMade,
+  request: ReadingRequest,
+  prompt: string,
+  text: string,
+  source: { path: 'own-key'; provider: string; model: string },
+  { stoppedEarly, now }: { stoppedEarly: boolean; now: Date },
+): ReadingRecord {
+  return {
+    ...waitingRecord(made, request, prompt),
+    state: 'kept',
+    keptAt: now.toISOString(),
+    text,
+    source,
+    stoppedEarly,
+  };
+}
+
 /** A pasted reading, kept as the answer to its waiting prompt: the same record, with the prompt's checks. */
 export function answeredRecord(waiting: ReadingRecord, text: string, now: Date): ReadingRecord {
   return { ...waiting, state: 'kept', keptAt: now.toISOString(), text };
```

`apps/web/src/lib/storage/profiles.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/storage/profiles.ts b/apps/web/src/lib/storage/profiles.ts
index c9dd2dc..451b336 100644
--- a/apps/web/src/lib/storage/profiles.ts
+++ b/apps/web/src/lib/storage/profiles.ts
@@ -2,6 +2,7 @@ import type { BirthInput, ChartEnvelope, ConventionsOverride } from '@yuhd/engin
 import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
 import type { BirthDetails, Resolved } from '../birth/resolve.ts';
 import { conventionsMatch } from '../chart/conventions.ts';
+import type { OwnKeyChoice } from '../reading/own-key/choice.ts';
 import { newestFirst, type ReadingRecord, WAITING_KEPT } from '../reading/record.ts';
 
 export type Sex = 'female' | 'male';
@@ -16,7 +17,8 @@ export type Profile = {
   conventions: ConventionsOverride;
   envelope: ChartEnvelope | null;
 };
-export type Settings = { activeProfile: string | null; jyotishStyle: 'south' | 'north' };
+/** `ownKey` is read back through `ownKeyChoice`: a provider since taken out of the presets is no choice. */
+export type Settings = { activeProfile: string | null; jyotishStyle: 'south' | 'north'; ownKey: OwnKeyChoice };
 export type ProfileStore = {
   /** False when the browser refused storage: profiles then last only as long as this page. */
   readonly persistent: boolean;
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/session.test.ts src/lib/reading/own-key/choice.test.ts`
Expected: PASS. (16 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/lib/reading/own-key/choice.test.ts apps/web/src/lib/reading/own-key/choice.ts apps/web/src/lib/reading/session.test.ts apps/web/src/lib/reading/session.ts apps/web/src/lib/storage/profiles.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/own-key/choice.test.ts apps/web/src/lib/reading/own-key/choice.ts apps/web/src/lib/reading/session.test.ts apps/web/src/lib/reading/session.ts apps/web/src/lib/storage/profiles.ts
git commit -m "feat(web): a reading kept from the visitor's key, and the choice it was made with" -m "ownKeyRecord keeps a reading written with the visitor's key as a copied prompt is kept, with what wrote it and whether it was stopped early (spec 6.1, 7). The provider and model last chosen are kept in the device's settings, and read back as none when the presets no longer have the provider." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 3: The book as it is written

Comps decision 8: "The book opens at once: the title, then 'Being written by Claude Opus 5.5, with your Anthropic key.' with a breathing point before it; the newest page's words arrive with a writing point at their end ... The contents list the pages asked for, those not yet begun dimmed." `WritingBook` draws it: the title and its line, the shown page and its words through `Prose`, and a foot the page fills (Task 6). The visitor follows the writing on to each new page, unless they turned back to an earlier one. `Prose` takes `writing`, which ends the last paragraph (or list item) with the writing point, breathing unless the visitor prefers reduced motion; `Contents` takes `coming`, the pages not yet begun, listed in italic with nothing to turn to and ", still to be written" for a screen reader. Class names are chosen clear of `global.css`'s, which the class guard checks: `.unwritten`, `.writing-foot` (`.coming` and `.foot` are the home page's).

**Files:**
- Create: `apps/web/src/components/reading/WritingBook.svelte`
- Modify: `apps/web/src/components/reading/Contents.svelte`
- Modify: `apps/web/src/components/reading/Prose.svelte`
- Test: `apps/web/src/components/reading/Contents.browser.test.ts`, `apps/web/src/components/reading/WritingBook.browser.test.ts`

**Interfaces:**
- Consumes: `BookPage` (`lib/reading/book.ts`); `Place`, `PromptFact` (`lib/reading/notes.ts`); `Prose` (Part 1).
- Produces: `WritingBook.svelte` (`title`, `sub`, `pages`, `writing`, `foot: Snippet`, `page` bindable, `facts`, `place`, `href`, `still`); `Prose` prop `writing?: boolean`; `Contents` prop `coming?: readonly string[]`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/Contents.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/Contents.browser.test.ts b/apps/web/src/components/reading/Contents.browser.test.ts
index 25b291b..7f752ca 100644
--- a/apps/web/src/components/reading/Contents.browser.test.ts
+++ b/apps/web/src/components/reading/Contents.browser.test.ts
@@ -48,4 +48,24 @@ describe("a reading's contents", () => {
     await expect.element(page.getByRole('button', { name: 'A new reading' })).toHaveAttribute('aria-current', 'page');
     await expect.element(page.getByRole('button', { name: 'Your gifts' })).not.toHaveAttribute('aria-current');
   });
+
+  it('lists the pages still to be written, dimmed, with nothing to turn to', async () => {
+    // #given a reading being written: its first page in, two more asked for
+    await render(Contents, {
+      pages: ['The core'],
+      coming: ['Your gifts', 'The year ahead'],
+      current: 0,
+      visited: new Set([0]),
+      earlier: [],
+      onMenu: false,
+      onturn: vi.fn(),
+      onopen: vi.fn(),
+      onnew: vi.fn(),
+    });
+    // #then the coming pages are listed as text, not buttons, and say they are still being written
+    expect([
+      page.getByRole('button', { name: 'Your gifts' }).elements().length,
+      document.querySelector('.unwritten')?.textContent,
+    ]).toEqual([0, 'Your gifts, still to be written']);
+  });
 });
```

`apps/web/src/components/reading/WritingBook.browser.test.ts`:

```ts
import '../../styles/global.css';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { bookOf } from '../../lib/reading/book';
import { parseReading } from '../../lib/reading/markdown';
import WritingBook from './WritingBook.svelte';

const pagesOf = (text: string) => bookOf(parseReading(text, new Set(['hd:type:manifestor']))).pages;
const foot = createRawSnippet(() => ({ render: () => '<p>The foot.</p>' }));

async function writing(text: string, still = true, live = true) {
  return await render(WritingBook, {
    title: 'The Deer Who Builds a House',
    sub: 'Being written by Claude Opus 5.5, with your Anthropic key.',
    pages: pagesOf(text),
    writing: live,
    foot,
    facts: new Map(),
    place: () => 'link' as const,
    href: (id: string) => id,
    still,
  });
}

const points = () => document.querySelectorAll('.prose .point');

describe('a reading as it is written', () => {
  it('shows its title, the writing line, its newest page and the foot', async () => {
    await writing('# The Deer\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧.');
    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer Who Builds a House' })).toBeVisible();
    await expect.element(page.getByText('Being written by Claude Opus 5.5, with your Anthropic key.')).toBeVisible();
    await expect.element(page.getByRole('heading', { level: 2, name: 'The core' })).toBeVisible();
    await expect.element(page.getByText('The foot.')).toBeVisible();
  });

  it('ends its words so far with a writing point, at the end of the last paragraph only', async () => {
    await writing('# T\n\n## The core\n\nFirst paragraph.\n\nSecond, still go');
    expect([points().length, points()[0]?.parentElement?.textContent]).toEqual([1, 'Second, still go']);
  });

  it('shows no writing point once the writing has ended', async () => {
    await writing('# T\n\n## The core\n\nAll of it.', true, false);
    expect(points().length).toBe(0);
  });

  it('turns to a page as it starts, the visitor following the writing', async () => {
    // #given a reading on its first page
    const book = await writing('# T\n\n## The core\n\nFirst.');
    // #when the next section begins
    await book.rerender({ pages: pagesOf('# T\n\n## The core\n\nFirst.\n\n## Your gifts\n\nSecond') });
    // #then the newest page is shown
    await expect.element(page.getByRole('heading', { level: 2, name: 'Your gifts' })).toBeVisible();
  });

  it('stays on a page the visitor turned back to, while the writing goes on', async () => {
    // #given a reading on its second page, turned back to the first
    const book = await writing('# T\n\n## The core\n\nFirst.\n\n## Your gifts\n\nSecond');
    await book.rerender({ page: 0 });
    // #when a third page begins
    await book.rerender({
      pages: pagesOf('# T\n\n## The core\n\nFirst.\n\n## Your gifts\n\nSecond.\n\n## The year ahead\n\nThird'),
    });
    // #then the visitor is still reading the first
    await expect.element(page.getByRole('heading', { level: 2, name: 'The core' })).toBeVisible();
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/WritingBook.browser.test.ts src/components/reading/Contents.browser.test.ts src/components/reading/Prose.browser.test.ts`
Expected: FAIL: the writing book's file can't be imported (Vite's dependency scan fails for the whole run, so the other files' tests time out too), and the coming-pages test.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/Contents.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/Contents.svelte b/apps/web/src/components/reading/Contents.svelte
index 8b92bfb..b173580 100644
--- a/apps/web/src/components/reading/Contents.svelte
+++ b/apps/web/src/components/reading/Contents.svelte
@@ -14,8 +14,10 @@ type Props = {
   onturn: (page: number) => void;
   onopen: (id: string) => void;
   onnew: () => void;
+  /** While a reading is written: the pages it was asked for that haven't begun, listed dimmed with nothing to turn to. */
+  coming?: readonly string[];
 };
-let { pages, current, visited, earlier, onMenu, onturn, onopen, onnew }: Props = $props();
+let { pages, current, visited, earlier, onMenu, onturn, onopen, onnew, coming = [] }: Props = $props();
 </script>
 
 <nav class="contents" aria-label="This reading">
@@ -24,7 +26,7 @@ let { pages, current, visited, earlier, onMenu, onturn, onopen, onnew }: Props =
       <path d="M6 1v10M1 6h10" stroke="currentColor" stroke-width="1.3"></path>
     </svg>A new reading
   </button>
-  {#if pages.length > 0}
+  {#if pages.length + coming.length > 0}
     <ol class="sections">
       {#each pages as title, i (i)}
         <li>
@@ -36,6 +38,9 @@ let { pages, current, visited, earlier, onMenu, onturn, onopen, onnew }: Props =
           >
         </li>
       {/each}
+      {#each coming as title, i (i)}
+        <li class="unwritten">{title}<span class="visually-hidden">, still to be written</span></li>
+      {/each}
     </ol>
   {/if}
   {#if earlier.length > 0}
@@ -101,6 +106,13 @@ let { pages, current, visited, earlier, onMenu, onturn, onopen, onnew }: Props =
     transition: color 0.3s var(--ease-out);
   }
 
+  .unwritten {
+    padding: 8px 0 8px 18px;
+    font-size: 18px;
+    font-style: italic;
+    color: var(--ink-3);
+  }
+
   .sections button:hover {
     color: var(--ink-2);
   }
@@ -182,7 +194,8 @@ let { pages, current, visited, earlier, onMenu, onturn, onopen, onnew }: Props =
       margin: 0;
     }
 
-    .sections button {
+    .sections button,
+    .unwritten {
       width: auto;
       padding: 4px 0 4px 12px;
       font-size: 16px;
```

`apps/web/src/components/reading/Prose.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/Prose.svelte b/apps/web/src/components/reading/Prose.svelte
index 8695f32..b0a126d 100644
--- a/apps/web/src/components/reading/Prose.svelte
+++ b/apps/web/src/components/reading/Prose.svelte
@@ -16,8 +16,10 @@ type Props = {
   href: (id: string) => string;
   /** The reading's IDs couldn't be rebuilt on this device: its tags are drawn, unchecked. */
   unchecked?: boolean;
+  /** The reading is still being written: its words so far end with the writing point (own-key comps decision 8). */
+  writing?: boolean;
 };
-let { blocks, facts, place, href, unchecked = false }: Props = $props();
+let { blocks, facts, place, href, unchecked = false, writing = false }: Props = $props();
 
 type Run = { nodes: Gathered[]; marks: MarkNode[] };
 type Drawn =
@@ -71,10 +73,10 @@ const nameOf = (mark: MarkNode): string =>
       <hr />
     {:else if part.kind === 'list'}
       <svelte:element this={part.ordered ? 'ol' : 'ul'} start={part.ordered ? part.start : undefined}>
-        {#each part.items as item, i (i)}<li>{@render inline(item.nodes)}{@render note(item.marks)}</li>{/each}
+        {#each part.items as item, i (i)}<li>{@render inline(item.nodes)}{#if writing && b === drawn.length - 1 && i === part.items.length - 1}<span class="point" aria-hidden="true"></span>{/if}{@render note(item.marks)}</li>{/each}
       </svelte:element>
     {:else}
-      <svelte:element this={part.tag}>{@render inline(part.run.nodes)}</svelte:element>
+      <svelte:element this={part.tag}>{@render inline(part.run.nodes)}{#if writing && b === drawn.length - 1}<span class="point" aria-hidden="true"></span>{/if}</svelte:element>
       {@render note(part.run.marks)}
     {/if}
   {/each}
@@ -167,6 +169,31 @@ const nameOf = (mark: MarkNode): string =>
     --mark-glow: none;
   }
 
+  /* The writing point: where the words so far end, breathing while the reading is written. */
+  .point {
+    display: inline-block;
+    width: 7px;
+    height: 7px;
+    margin-left: 4px;
+    border-radius: 50%;
+    vertical-align: middle;
+    background: var(--arc);
+    box-shadow: 0 0 12px 2px rgb(255 226 180 / 0.55);
+    animation: breathe 1.6s var(--ease-out) infinite;
+  }
+
+  @keyframes breathe {
+    50% {
+      opacity: 0.45;
+    }
+  }
+
+  @media (prefers-reduced-motion: reduce) {
+    .point {
+      animation: none;
+    }
+  }
+
   .flag {
     margin-left: 4px;
     font-size: 15px;
```

`apps/web/src/components/reading/WritingBook.svelte`:

```svelte
<script lang="ts">
import type { Snippet } from 'svelte';
import type { BookPage } from '../../lib/reading/book';
import type { Place, PromptFact } from '../../lib/reading/notes';
import Prose from './Prose.svelte';

/**
 * A reading as it is written with the visitor's key (own-key comps decision 8): the book opens at once, its newest
 * page filling as the words arrive and ending with the writing point; the visitor follows the writing, unless they
 * turned back to an earlier page. The foot holds the tally and Stop, or how the writing ended.
 */
type Props = {
  title: string;
  sub: string;
  pages: readonly BookPage[];
  /** Still being written: the line under the title breathes, and the words so far end with the writing point. */
  writing: boolean;
  foot: Snippet;
  page?: number;
  facts: ReadonlyMap<string, readonly PromptFact[]>;
  place: (id: string) => Place;
  href: (id: string) => string;
  still: boolean;
};
let { title, sub, pages, writing, foot, page = $bindable(0), facts, place, href, still }: Props = $props();

let shownPages = 0;
$effect(() => {
  const count = pages.length;
  // The visitor on the newest page follows the writing on to the next; one who turned back stays where they are.
  if (count > shownPages && page >= shownPages - 1) page = Math.max(0, count - 1);
  shownPages = count;
});

const shown = $derived(pages[page] ?? pages.at(-1));
</script>

<article class="leaf" aria-busy={writing}>
  <h1 tabindex="-1">{title}</h1>
  <p class="sub" class:live={writing && !still} class:writing>{sub}</p>
  {#if shown?.title}<h2>{shown.title}</h2>{/if}
  {#if shown}
    <Prose
      blocks={shown.blocks}
      {facts}
      {place}
      {href}
      writing={writing && shown === pages.at(-1)}
    />
  {/if}
  <div class="writing-foot">{@render foot()}</div>
</article>

<style>
  .leaf {
    min-height: 560px;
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

  .sub {
    max-width: 56ch;
    margin: 0 0 40px;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-2);
  }

  /* While it writes, a breathing point leads the line under the title. */
  .sub.writing::before {
    content: '';
    display: inline-block;
    width: 6px;
    height: 6px;
    margin: 0 10px 2px 0;
    border-radius: 50%;
    background: var(--arc);
    box-shadow: 0 0 10px rgb(255 226 180 / 0.8);
  }

  .sub.live::before {
    animation: breathe 2.4s var(--ease-out) infinite;
  }

  @keyframes breathe {
    50% {
      opacity: 0.45;
    }
  }
</style>
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/WritingBook.browser.test.ts src/components/reading/Contents.browser.test.ts src/components/reading/Prose.browser.test.ts`
Expected: PASS on Chromium and WebKit. (34 tests in this run: 17 on each browser)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/Contents.browser.test.ts apps/web/src/components/reading/Contents.svelte apps/web/src/components/reading/Prose.svelte apps/web/src/components/reading/WritingBook.browser.test.ts apps/web/src/components/reading/WritingBook.svelte; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/Contents.browser.test.ts apps/web/src/components/reading/Contents.svelte apps/web/src/components/reading/Prose.svelte apps/web/src/components/reading/WritingBook.browser.test.ts apps/web/src/components/reading/WritingBook.svelte
git commit -m "feat(web): the book as it is written, ending at the writing point" -m "Own-key comps decision 8: a reading written with the visitor's key opens as a book at once; its newest page fills as the words arrive and ends with a breathing point of Arc Light, the visitor following the writing unless they turned back, and the contents list the pages asked for that haven't begun, dimmed." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 4: The own-key section

Comps decisions 1 to 7 and 10: "Or write it with your own key", folded to its providers' names until one is chosen, eight hosted then "On this computer: Ollama, LM Studio", as words underlined in Arc Light; the data note naming the provider; the key with "Make one at <host>"; Remember on this device and its warning; the model, its list the provider gave with "Recommended" first; and Write my reading, which takes the Ember once a key's models are listed (`onready` tells the page, which turns Copy prompt quiet). A key is cleaned as it is pasted (plan 2a's `cleanKey`), held or remembered in the ring, and its models listed, a list still on its way called off when the key or provider changes. A server on this computer lists its models at once, with its start line and the browser's rules. With a key held and the last choice listed, it can lead as "Write it with your key": the provider and model in a line, "change", and "Forget it". A problem from the page's last reading shows under Write my reading in its plain words, the key's field marked for a rejected key and the model list opened for a model it lacks. Connect OpenRouter shows only when the page passes `onconnect` (Task 7). `untrack` marks the props' first values as the section's start (Svelte warns on a prop read once); `.own-actions` keeps clear of `global.css`'s `.actions`.

**Files:**
- Create: `apps/web/src/components/reading/OwnKey.svelte`
- Test: `apps/web/src/components/reading/OwnKey.browser.test.ts`

**Interfaces:**
- Consumes: `KeyRing`, `cleanKey` (`keys.ts`); `ListedModels` (`models.ts`); `PRESETS`, `Preset`, `presetById` (`presets.ts`); `Problem`, `problemWords` (`problems.ts`); `Model` (`adapter.ts`); `OwnKeyChoice` (Task 2).
- Produces: `OwnKey.svelte` (`ring`, `choice`, `list(preset, key, signal)`, `ready`, `leading`, `problem`, `onready`, `onwrite(asked)`, `onconnect?(remember)`, `onchoose(choice)`) and its `WriteAsked` (`preset`, `model`, `key`).

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/OwnKey.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { Model } from '../../lib/reading/own-key/adapter';
import { KEYS_ITEM, KeyRing } from '../../lib/reading/own-key/keys';
import type { ListedModels } from '../../lib/reading/own-key/models';
import type { Preset } from '../../lib/reading/own-key/presets';
import type { Problem } from '../../lib/reading/own-key/problems';
import OwnKey from './OwnKey.svelte';

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => {
      items.delete(key);
    },
    setItem: (key, value) => {
      items.set(key, String(value));
    },
  };
}

const CLAUDE: Model[] = [
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', maxOutput: 128000 },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5' },
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5' },
];

type Options = {
  leading?: boolean;
  problem?: Problem | null;
  listed?: ListedModels;
  storage?: Storage;
  choice?: { preset: string; model: string } | null;
};

async function section(options: Options = {}) {
  const storage = options.storage ?? memoryStorage();
  const ring = new KeyRing(storage);
  const lists: { preset: string; key: string }[] = [];
  const list = vi.fn(async (preset: Preset, key: string) => {
    lists.push({ preset: preset.id, key });
    return options.listed ?? { ok: true as const, models: CLAUDE };
  });
  const onwrite = vi.fn();
  const onconnect = vi.fn();
  const onchoose = vi.fn();
  const onready = vi.fn();
  const view = await render(OwnKey, {
    ring,
    choice: options.choice ?? null,
    list,
    ready: true,
    leading: options.leading ?? false,
    problem: options.problem ?? null,
    onready,
    onwrite,
    onconnect,
    onchoose,
  });
  return { view, ring, storage, lists, onwrite, onconnect, onchoose, onready };
}

const keyField = () => page.getByLabelText('Your Anthropic key');
const write = () => page.getByRole('button', { name: 'Write my reading' });
const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();

describe('your own key, in the menu', () => {
  it('folds to its providers until one is chosen: the eight hosted, then the two on this computer', async () => {
    await section();
    const names = [...document.querySelectorAll('.providers button')].map((b) => b.textContent);
    expect([names, keyField().elements().length]).toEqual([
      ['Anthropic', 'OpenAI', 'OpenRouter', 'DeepSeek', 'Gemini', 'Mistral', 'Groq', 'xAI', 'Ollama', 'LM Studio'],
      0,
    ]);
  });

  it('names the chosen provider in its data note, and asks for its key, with where to make one', async () => {
    await section();
    await choose('Anthropic');
    await expect
      .element(
        page.getByText(
          "Your browser sends the prompt straight to Anthropic. yuhd's server never sees your key or your chart.",
        ),
      )
      .toBeVisible();
    await expect
      .element(page.getByRole('link', { name: /Make one at platform\.claude\.com/ }))
      .toHaveAttribute('href', 'https://platform.claude.com/keys/api-keys');
    await expect.element(write()).toBeDisabled();
  });

  it('holds a pasted key for the visit, lists its models, the recommended first, and takes the Ember', async () => {
    // #given Anthropic chosen
    const { ring, storage, lists, onready } = await section();
    await choose('Anthropic');
    // #when a key is pasted
    await keyField().fill('sk-ant-api03-test');
    // #then the key is held, its models listed, and Write my reading is the one Ember
    await expect.element(page.getByRole('button', { name: /^Model: Claude Opus 5\.5/ })).toBeVisible();
    expect([ring.key('anthropic'), storage.getItem(KEYS_ITEM), lists, onready.mock.lastCall]).toEqual([
      'sk-ant-api03-test',
      null,
      [{ preset: 'anthropic', key: 'sk-ant-api03-test' }],
      [true],
    ]);
    await expect.element(write()).toHaveClass('go');
  });

  it("refuses a pasted key that can't be one, and asks the provider nothing", async () => {
    const { lists } = await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant api03');
    await expect
      .element(page.getByText('That doesn’t look like a key. Copy it again from the provider’s page.'))
      .toBeVisible();
    expect(lists).toEqual([]);
  });

  it('remembers the key on this device when asked, with its warning, and holds it only for the visit when unticked', async () => {
    const { storage } = await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-test');
    await expect.element(page.getByRole('button', { name: /^Model: / })).toBeVisible();
    await page.getByRole('checkbox', { name: 'Remember on this device' }).click();
    await expect
      .element(
        page.getByText(/Anyone using this browser can use it, and any script running on this site could read it/),
      )
      .toBeVisible();
    const remembered = storage.getItem(KEYS_ITEM);
    await page.getByRole('checkbox', { name: 'Remember on this device' }).click();
    expect([remembered, storage.getItem(KEYS_ITEM)]).toEqual([
      JSON.stringify({ anthropic: 'sk-ant-api03-test' }),
      null,
    ]);
  });

  it('lets the visitor choose another model, keeping the choice', async () => {
    const { onchoose } = await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-test');
    await page.getByRole('button', { name: /^Model: / }).click();
    await page.getByRole('option', { name: /Claude Sonnet 5\.5/ }).click();
    await expect.element(page.getByRole('button', { name: /^Model: Claude Sonnet 5\.5/ })).toBeVisible();
    expect(onchoose).toHaveBeenLastCalledWith({ preset: 'anthropic', model: 'claude-sonnet-5-5' });
  });

  it('asks for the reading with the provider, the model and the key', async () => {
    const { onwrite } = await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-test');
    await write().click();
    expect(onwrite).toHaveBeenCalledOnce();
    const [asked] = onwrite.mock.lastCall ?? [];
    expect([asked.preset.id, asked.model.id, asked.key]).toEqual(['anthropic', 'claude-opus-5-5', 'sk-ant-api03-test']);
  });

  it("says a provider's refusal of the list in plain words, the key's field marked", async () => {
    await section({ listed: { ok: false, problem: { kind: 'key', said: 'invalid x-api-key' } } });
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-wrong');
    await expect
      .element(
        page.getByText(
          /Anthropic didn’t accept this key\. Check it, or make a new one at platform\.claude\.com\/keys\/api-keys\./,
        ),
      )
      .toBeVisible();
    await expect.element(keyField()).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows what went wrong with the last reading under Write my reading, the model list opened for a model it lacks', async () => {
    const storage = memoryStorage();
    new KeyRing(storage).remember('anthropic', 'sk-ant-api03-test');
    await section({
      storage,
      choice: { preset: 'anthropic', model: 'claude-opus-5-5' },
      problem: { kind: 'model', said: null },
    });
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('Anthropic has no model called claude-opus-5-5 that this key can use. Choose another.');
    await expect.element(page.getByRole('listbox', { name: 'Models this key can use' })).toBeVisible();
  });

  it('leads, once a key is held, with the provider and model in a line, and forgets the key when asked', async () => {
    // #given a key remembered from an earlier visit, and the choice made then
    const storage = memoryStorage();
    new KeyRing(storage).remember('anthropic', 'sk-ant-api03-test');
    const { ring } = await section({
      storage,
      leading: true,
      choice: { preset: 'anthropic', model: 'claude-opus-5-5' },
    });
    // #then it leads with the provider and model, Write my reading the Ember
    await expect.element(page.getByText('Write it with your key')).toBeVisible();
    await expect.element(page.getByText('Anthropic · Claude Opus 5.5')).toBeVisible();
    await expect.element(write()).toHaveClass('go');
    // #when the visitor forgets the key
    await page.getByRole('button', { name: 'Forget it' }).click();
    // #then it is gone from the device, and the key's field asks again
    expect(ring.key('anthropic')).toBeUndefined();
    await expect.element(keyField()).toBeVisible();
  });

  it('asks a server on this computer for its models with no key, with its start line and the browser’s rules', async () => {
    const { lists } = await section({ listed: { ok: true, models: [{ id: 'llama3.3:70b', name: 'llama3.3:70b' }] } });
    await choose('Ollama');
    await expect.element(page.getByText(/OLLAMA_ORIGINS=https:\/\/yuhd\.com/)).toBeVisible();
    await expect.element(page.getByText(/Safari can’t reach them at all/)).toBeVisible();
    await expect.element(page.getByRole('button', { name: /^Model: llama3\.3:70b/ })).toBeVisible();
    expect([lists, document.querySelectorAll('input[type="password"]').length]).toEqual([
      [{ preset: 'ollama', key: '' }],
      0,
    ]);
  });

  it('connects OpenRouter with no key to copy, carrying the visitor’s Remember', async () => {
    const { onconnect } = await section();
    await choose('OpenRouter');
    await expect
      .element(page.getByText(/It starts with a \$5 spending cap, which you can change on OpenRouter’s page\./))
      .toBeVisible();
    await page.getByRole('checkbox', { name: 'Remember on this device' }).click();
    await page.getByRole('button', { name: 'Connect OpenRouter' }).click();
    expect(onconnect).toHaveBeenCalledWith(true);
  });

  it('takes only a pasted OpenRouter key where the page offers no sign-in', async () => {
    await render(OwnKey, {
      ring: new KeyRing(memoryStorage()),
      choice: null,
      list: vi.fn(async () => ({ ok: true as const, models: CLAUDE })),
      ready: true,
      leading: false,
      problem: null,
      onready: vi.fn(),
      onwrite: vi.fn(),
      onchoose: vi.fn(),
    });
    await choose('OpenRouter');
    await expect.element(page.getByLabelText('Or paste an OpenRouter key')).toBeVisible();
    expect(page.getByRole('button', { name: 'Connect OpenRouter' }).elements()).toHaveLength(0);
  });

  it('moves between choices by keyboard', async () => {
    await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-test');
    await page.getByRole('button', { name: /^Model: / }).click();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('listbox', { name: 'Models this key can use' })).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/OwnKey.browser.test.ts`
Expected: FAIL: the section's file can't be imported.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/OwnKey.svelte`:

```svelte
<script lang="ts">
import { untrack } from 'svelte';
import type { Model } from '../../lib/reading/own-key/adapter';
import type { OwnKeyChoice } from '../../lib/reading/own-key/choice';
import { cleanKey, type KeyRing } from '../../lib/reading/own-key/keys';
import type { ListedModels } from '../../lib/reading/own-key/models';
import { PRESETS, type Preset, presetById } from '../../lib/reading/own-key/presets';
import { type Problem, problemWords } from '../../lib/reading/own-key/problems';

/**
 * "Or write it with your own key" (spec §7, own-key comps decisions 1-7, 10): the providers as words, the chosen one's
 * data note, its key, Remember on this device, its models and Write my reading; once a key is held it can lead the
 * menu's foot as "Write it with your key". Nothing is sent until the visitor pastes a key or chooses a local server.
 */
export type WriteAsked = { preset: Preset; model: Model; key: string };
type Props = {
  ring: KeyRing;
  /** The provider and model last chosen on this device. */
  choice: OwnKeyChoice | null;
  /** Lists a key's models; called off through `signal` when the visitor changes the key or the provider. */
  list: (preset: Preset, key: string, signal: AbortSignal) => Promise<ListedModels>;
  /** The charts are worked out, so the prompt can be made. */
  ready: boolean;
  /** A key is held for the chosen provider, so this leads the menu's foot (comps decision 5). */
  leading: boolean;
  /** What went wrong the last time a reading was asked for, shown under Write my reading. */
  problem: Problem | null;
  /** Whether a key's models are listed, so the page turns Copy prompt quiet and gives this the Ember. */
  onready: (ready: boolean) => void;
  onwrite: (asked: WriteAsked) => void;
  /** Connect OpenRouter, keeping its key on this device when Remember is ticked; without it, OpenRouter takes a pasted key. */
  onconnect?: (remember: boolean) => void;
  onchoose: (choice: OwnKeyChoice) => void;
};
let { ring, choice, list, ready, leading, problem, onready, onwrite, onconnect, onchoose }: Props = $props();
const uid = $props.id();

const HOSTED = PRESETS.filter((preset) => !preset.local);
const LOCAL = PRESETS.filter((preset) => preset.local);
const CONNECT_NOTE =
  'Sign in there and come back with a key: nothing to copy. It starts with a $5 spending cap, which you can change on OpenRouter’s page.';
const localNote = (server: Preset): string =>
  `${server.local?.start ?? ''} Your browser may ask to let this site reach apps on this computer: allow it. Safari can’t reach them at all; use another browser for ${server.name}.`;
const WARNING =
  'Kept in this browser until you forget it. Anyone using this browser can use it, and any script running on this site could read it; the only script yuhd.com doesn’t serve itself is its own page counter, Umami.';

// The choice is where the section starts; the visitor's own choosing takes over from there.
let presetId = $state<string | null>(untrack(() => choice?.preset ?? null));
let keyText = $state('');
let keyProblem = $state<string | null>(null);
let remember = $state(false);
let keptNote = $state<string | null>(null);
let models = $state.raw<Model[] | null>(null);
let modelId = $state<string | null>(untrack(() => choice?.model ?? null));
let listProblem = $state.raw<Problem | null>(null);
let listing = $state(false);
let picking = $state(false);
let changing = $state(false);
let asking: AbortController | null = null;
let typing: ReturnType<typeof setTimeout> | undefined;

const preset = $derived(presetId ? (presetById(presetId) ?? null) : null);
const held = $derived(preset ? ring.key(preset.id) : undefined);
const model = $derived(models?.find((m) => m.id === modelId) ?? models?.[0] ?? null);
const canWrite = $derived(ready && model !== null && listProblem === null);
const shownProblem = $derived(listProblem ?? problem);
const shows = $derived(leading && !changing && held !== undefined && model !== null ? 'leading' : 'form');

$effect(() => onready(model !== null && listProblem === null));
$effect(() => {
  if (problem?.kind === 'model') picking = true;
});

/** Asks the provider for the key's models, calling off a list still on its way. */
async function listFor(chosen: Preset, key: string): Promise<void> {
  asking?.abort();
  const call = new AbortController();
  asking = call;
  listing = true;
  listProblem = null;
  models = null;
  try {
    const listed = await list(chosen, key, call.signal);
    if (call.signal.aborted) return;
    if (listed.ok) models = listed.models;
    else listProblem = listed.problem;
  } catch (error) {
    if (!call.signal.aborted) {
      console.error('yuhd: the models could not be listed', error);
      listProblem = { kind: 'other', said: null };
    }
  } finally {
    if (asking === call) listing = false;
  }
}

function choosePreset(next: Preset): void {
  presetId = next.id;
  keyText = '';
  keyProblem = null;
  keptNote = null;
  picking = false;
  remember = ring.isRemembered(next.id);
  models = null;
  listProblem = null;
  if (choice?.preset !== next.id) modelId = null;
}

function keep(chosen: Preset, key: string): void {
  keptNote = null;
  if (!remember) ring.hold(chosen.id, key);
  else if (!ring.remember(chosen.id, key)) keptNote = 'This browser won’t keep it, so it is held for this visit only.';
}

function pasted(text: string): void {
  keyText = text;
  clearTimeout(typing);
  const chosen = preset;
  if (!chosen) return;
  typing = setTimeout(() => {
    const cleaned = cleanKey(text);
    if (!cleaned.ok) {
      keyProblem = text.trim() === '' ? null : cleaned.problem;
      models = null;
      return;
    }
    keyProblem = null;
    keep(chosen, cleaned.key);
    void listFor(chosen, cleaned.key);
  }, 250);
}

function toggleRemember(): void {
  remember = !remember;
  const chosen = preset;
  const key = chosen ? ring.key(chosen.id) : undefined;
  if (chosen && key !== undefined) keep(chosen, key);
}

function pick(next: Model): void {
  modelId = next.id;
  picking = false;
  if (preset) onchoose({ preset: preset.id, model: next.id });
}

function forget(): void {
  if (!preset) return;
  ring.forget(preset.id);
  changing = true;
  remember = false;
  models = null;
  keyText = '';
}

function writeIt(): void {
  const key = preset?.local ? '' : preset ? ring.key(preset.id) : undefined;
  if (!preset || !model || key === undefined) return;
  onchoose({ preset: preset.id, model: model.id });
  onwrite({ preset, model, key });
}

function closeOnEscape(event: KeyboardEvent): void {
  if (event.key === 'Escape') picking = false;
}

// A chosen provider with a key held, or a local server, lists its models at once; a remembered key and the last choice
// so can lead the menu's foot (comps decision 5).
$effect(() => {
  const start = preset;
  if (!start) return;
  const key = start.local ? '' : ring.key(start.id);
  if (key !== undefined) void listFor(start, key);
  remember = ring.isRemembered(start.id);
  return () => asking?.abort();
});

const recommended = $derived(models?.filter((m) => preset?.recommended.includes(m.id.replace(/^models\//, ''))) ?? []);
const others = $derived(models?.filter((m) => !recommended.includes(m)) ?? []);
</script>

{#snippet dataNote(chosen: Preset)}
  {#if chosen.local}
    <p class="data-note">Your browser sends the prompt straight to <b>{chosen.name}</b>, on this computer. Nothing leaves it.</p>
  {:else}
    <p class="data-note">
      Your browser sends the prompt straight to <b>{chosen.name}</b>. yuhd's server never sees your key or your chart.
    </p>
  {/if}
{/snippet}

{#snippet writeButton()}
  <button type="button" class={canWrite ? 'go' : 'quiet'} disabled={!canWrite} onclick={writeIt}>
    Write my reading
    {#if canWrite}
      <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true">
        <path d="M1 7h16M12 2l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8"></path>
      </svg>
    {/if}
  </button>
{/snippet}

{#snippet problemLine(chosen: Preset)}
  {#if shownProblem}
    <p class="problem" role="alert">{problemWords(shownProblem, chosen, model?.id ?? modelId ?? 'this model')}</p>
  {/if}
{/snippet}

<section class="path" aria-labelledby="{uid}-own">
  {#if shows === 'leading' && preset && model}
    <p class="label" id="{uid}-own">Write it with your key</p>
    <p class="chosen">
      <span>{preset.name} · {model.name}</span><button type="button" class="quiet" onclick={() => (changing = true)}>change</button>
    </p>
    {@render dataNote(preset)}
    <div class="own-actions">{@render writeButton()}</div>
    {@render problemLine(preset)}
    <p class="held">
      {ring.isRemembered(preset.id) ? 'Your key is remembered on this device.' : 'Your key is held for this visit only.'}
      <button type="button" class="quiet" onclick={forget}>Forget it</button>
    </p>
  {:else}
    <p class="label" id="{uid}-own">Or write it with your own key</p>
    <ul class="providers" aria-label="Providers">
      {#each HOSTED as option (option.id)}
        <li><button type="button" aria-pressed={option.id === presetId} onclick={() => choosePreset(option)}>{option.name}</button></li>
      {/each}
    </ul>
    <div class="local">
      <span class="label small" aria-hidden="true">On this computer</span>
      <ul class="providers" aria-label="Servers on this computer">
        {#each LOCAL as option (option.id)}
          <li><button type="button" aria-pressed={option.id === presetId} onclick={() => choosePreset(option)}>{option.name}</button></li>
        {/each}
      </ul>
    </div>
    {#if preset}
      {@render dataNote(preset)}
      <div class="fields">
        {#if preset.local}
          <p class="note">{localNote(preset)}</p>
        {:else}
          {#if preset.id === 'openrouter' && onconnect}
            <div class="own-actions">
              <button type="button" class="quiet" onclick={() => onconnect(remember)}>Connect OpenRouter</button>
            </div>
            <p class="note">{CONNECT_NOTE}</p>
          {/if}
          <div class="field">
            <label class="label" for="{uid}-key"
              >{preset.id === 'openrouter' ? 'Or paste an OpenRouter key' : `Your ${preset.name} key`}</label
            >
            <span class="key-row">
              <input
                id="{uid}-key"
                class="line"
                type="password"
                autocomplete="off"
                spellcheck="false"
                placeholder={held !== undefined ? 'Held for this visit; paste another to change it' : 'Paste it here'}
                aria-invalid={keyProblem !== null || shownProblem?.kind === 'key'}
                value={keyText}
                oninput={(event) => pasted(event.currentTarget.value)}
              />
              {#if preset.keyPage}
                <a class="quiet" href={preset.keyPage} target="_blank" rel="noopener noreferrer"
                  >Make one at {new URL(preset.keyPage).hostname}<span class="visually-hidden"> (opens in a new tab)</span></a
                >
              {/if}
            </span>
          </div>
          {#if keyProblem}<p class="problem" role="alert">{keyProblem}</p>{/if}
          <button type="button" class="remember" role="checkbox" aria-checked={remember} onclick={toggleRemember}>
            <span class="box" aria-hidden="true"></span>Remember on this device
          </button>
          {#if remember}<p class="warning">{WARNING}</p>{/if}
          {#if keptNote}<p class="warning">{keptNote}</p>{/if}
        {/if}
        <div class="model-row">
          <span class="label" aria-hidden="true">Model</span>
          {#if model}
            <button type="button" class="model" aria-expanded={picking} onclick={() => (picking = !picking)}
              ><span class="visually-hidden">Model: </span>{model.name}</button
            >
          {:else}
            <span class="model none">{listing ? 'Asking for its models…' : preset.local ? 'Start it to see its models' : 'Paste a key to see its models'}</span>
          {/if}
        </div>
        {#if picking && models}
          <ul class="models" role="listbox" aria-label="Models this key can use">
            {#if recommended.length > 0}<li role="presentation" class="group">Recommended</li>{/if}
            {#each recommended as option (option.id)}
              <li role="option" aria-selected={option === model} tabindex="0" onclick={() => pick(option)} onkeydown={(event) => event.key === 'Enter' && pick(option)}>{option.name}</li>
            {/each}
            {#if others.length > 0}<li role="presentation" class="group">{recommended.length > 0 ? 'Everything else this key can use' : 'Models this key can use'}</li>{/if}
            {#each others as option (option.id)}
              <li role="option" aria-selected={option === model} tabindex="0" onclick={() => pick(option)} onkeydown={(event) => event.key === 'Enter' && pick(option)}>{option.name}</li>
            {/each}
          </ul>
        {/if}
        <div class="own-actions write">{@render writeButton()}</div>
        {@render problemLine(preset)}
      </div>
    {/if}
  {/if}
</section>

<svelte:window onkeydown={closeOnEscape} />

<style>
  .path {
    margin: 44px 0 0;
    padding-top: 22px;
    border-top: 1px solid rgb(241 234 217 / 0.1);
  }

  button {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    cursor: pointer;
  }

  .label {
    display: block;
    margin: 0 0 12px;
    font: 600 15px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  .label.small {
    display: inline;
    margin: 0 4px 0 0;
  }

  .data-note {
    max-width: 58ch;
    margin: 6px 0 22px;
    font-size: 16px;
    font-style: italic;
    color: var(--ink-3);
  }

  .data-note b {
    font-style: normal;
    font-weight: 480;
    color: var(--ink-2);
  }

  .note,
  .warning,
  .held {
    max-width: 56ch;
    font-size: 16px;
    font-style: italic;
    color: var(--ink-2);
  }

  .warning {
    margin: 10px 0 0 28px;
  }

  .held {
    margin: 14px 0 0;
    font-size: 15px;
    color: var(--ink-3);
  }

  .chosen {
    margin: 0 0 6px;
    font-size: 18px;
    color: var(--ink-2);
  }

  .chosen .quiet,
  .held .quiet {
    margin-left: 10px;
  }

  .providers {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 22px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .providers button {
    padding: 4px 0;
    border-bottom: 1px solid transparent;
    font-size: 19px;
    color: var(--ink-3);
  }

  .providers button:hover {
    color: var(--ink-2);
  }

  .providers [aria-pressed='true'] {
    border-bottom-color: var(--arc);
    color: var(--ink);
  }

  .local {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 6px 22px;
    margin: 10px 0 0;
  }

  .fields {
    margin-top: 6px;
  }

  .field {
    display: block;
    margin: 0 0 6px;
  }

  .key-row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 10px 22px;
  }

  .line {
    width: 100%;
    max-width: 30ch;
    padding: 6px 0;
    border: 0;
    border-bottom: 1px solid var(--ink-3);
    background: transparent;
    font: inherit;
    font-size: 19px;
    letter-spacing: 0.04em;
    color: var(--ink);
    outline: none;
  }

  .line:focus {
    border-color: var(--arc);
  }

  .line[aria-invalid='true'] {
    border-color: var(--error);
  }

  .line::placeholder {
    font-style: italic;
    color: var(--ink-3);
  }

  .key-row .quiet {
    font-size: 16px;
    color: var(--ink-2);
  }

  .quiet {
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  button.quiet {
    font-size: 19px;
  }

  button.quiet:disabled {
    color: var(--ink-3);
    text-decoration-color: transparent;
    cursor: default;
  }

  .chosen button.quiet,
  .held button.quiet {
    font-size: inherit;
  }

  .remember {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    margin: 18px 0 0;
    font-size: 17px;
    color: var(--ink-2);
  }

  .box {
    display: inline-grid;
    width: 16px;
    height: 16px;
    place-items: center;
    border: 1px solid var(--ink-3);
    border-radius: 3px;
  }

  .remember[aria-checked='true'] .box {
    border-color: var(--arc);
  }

  .remember[aria-checked='true'] .box::after {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 1px;
    background: var(--arc);
  }

  .model-row {
    display: flex;
    align-items: baseline;
    gap: 14px;
    margin: 26px 0 0;
  }

  .model-row .label {
    margin: 0;
  }

  .model {
    padding: 4px 0;
    border-bottom: 1px solid var(--ink-4);
    font-size: 19px;
    color: var(--ink);
  }

  .model.none {
    border-bottom-color: transparent;
    font-style: italic;
    color: var(--ink-3);
  }

  .models {
    max-width: 46ch;
    margin: 14px 0 0;
    padding: 0;
    list-style: none;
  }

  .models .group {
    margin: 16px 0 6px;
    font: 600 13px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .models [role='option'] {
    position: relative;
    padding: 7px 0 7px 18px;
    font-size: 18px;
    color: var(--ink-2);
    cursor: pointer;
    outline: none;
  }

  .models [role='option']:hover,
  .models [role='option']:focus-visible,
  .models [aria-selected='true'] {
    color: var(--ink);
  }

  .models [aria-selected='true']::before {
    content: '';
    position: absolute;
    top: 50%;
    left: 0;
    width: 5px;
    height: 5px;
    margin-top: -2.5px;
    border-radius: 50%;
    background: var(--arc);
    box-shadow: 0 0 8px rgb(255 226 180 / 0.7);
  }

  .own-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px 26px;
  }

  .own-actions.write {
    margin-top: 30px;
  }

  .problem {
    max-width: 58ch;
    margin: 16px 0 0;
    font-size: 17px;
    line-height: 1.5;
    color: var(--error);
  }
</style>
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/OwnKey.browser.test.ts`
Expected: PASS on Chromium and WebKit. (28 tests in this run: 14 on each browser)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/OwnKey.browser.test.ts apps/web/src/components/reading/OwnKey.svelte; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/OwnKey.browser.test.ts apps/web/src/components/reading/OwnKey.svelte
git commit -m "feat(web): the own-key section of the menu's foot" -m "Own-key comps decisions 1 to 7 and 10: the providers as words, the chosen one named in its data note, its key with where to make one, Remember on this device with its warning, its models with the recommended first, and Write my reading, which takes the Ember once a key's models are listed. A server on this computer shows its start line and the browser's rules; OpenRouter connects with no key to copy. With a key held it can lead as Write it with your key, and Forget it takes the key off the device." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 5: The menu's second path

Comps decisions 1 and 5: the own-key section sits under "Take it to a chat", and leads the menu's foot once a key is held. `Menu` takes `path`, a snippet it renders after its take section, or before it when `pathLeads`, and hands it a way to read the menu's request when it asks, so a reading is written from the choices as they are when Write my reading is pressed (the test's stand-in reads the voice chosen after it rendered). The test's helper is `comesBefore`: Biome reads a function named `before` as a duplicate test hook.

**Files:**
- Modify: `apps/web/src/components/reading/Menu.svelte`
- Test: `apps/web/src/components/reading/Menu.browser.test.ts`

**Interfaces:**
- Consumes: `ReadingRequest` (`lib/reading/menu.ts`).
- Produces: `Menu` props `path?: Snippet<[() => ReadingRequest]>` and `pathLeads?: boolean`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/Menu.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/Menu.browser.test.ts b/apps/web/src/components/reading/Menu.browser.test.ts
index 4c20551..ceabd5a 100644
--- a/apps/web/src/components/reading/Menu.browser.test.ts
+++ b/apps/web/src/components/reading/Menu.browser.test.ts
@@ -1,4 +1,5 @@
 import '../../styles/global.css';
+import { createRawSnippet } from 'svelte';
 import { describe, expect, it, vi } from 'vitest';
 import { page, userEvent } from 'vitest/browser';
 import { render } from 'vitest-browser-svelte';
@@ -246,4 +247,55 @@ describe('the menu', () => {
     expect(han?.getBoundingClientRect().height ?? 0).toBeLessThan(size * 2);
     target.remove();
   });
+
+  describe('with a second path', () => {
+    /** A stand-in for the own-key section: its button reads the menu's request when pressed, as Write my reading does. */
+    const path = createRawSnippet((request: () => () => ReadingRequest) => ({
+      render: () => '<section aria-label="Your own key"><button type="button">Write my reading</button></section>',
+      setup: (node: Element) => {
+        const button = node.querySelector('button');
+        button?.addEventListener('click', () => {
+          button.textContent = `Asked in a ${request()().voice} voice`;
+        });
+      },
+    }));
+
+    async function withPath(pathLeads: boolean) {
+      return await render(Menu, {
+        child: false,
+        age: 35,
+        rough: false,
+        returning: false,
+        ready: true,
+        quiet: false,
+        oncopy: vi.fn(),
+        ondownload: vi.fn(),
+        path,
+        pathLeads,
+      });
+    }
+    const comesBefore = (a: Element | null, b: Element | null): boolean =>
+      Boolean(a && b && a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
+
+    it('sets it under the chat path, as the second section (own-key comps decision 1)', async () => {
+      await withPath(false);
+      const take = document.querySelector('.take');
+      const own = document.querySelector('[aria-label="Your own key"]');
+      expect(comesBefore(take, own)).toBe(true);
+    });
+
+    it('sets it first when it leads, a key being held (comps decision 5)', async () => {
+      await withPath(true);
+      const take = document.querySelector('.take');
+      const own = document.querySelector('[aria-label="Your own key"]');
+      expect(comesBefore(own, take)).toBe(true);
+    });
+
+    it("hands it the menu's request as it is when it asks, the voice chosen since included", async () => {
+      await withPath(false);
+      await page.getByText(/straight talk/i).click();
+      await page.getByRole('button', { name: 'Write my reading' }).click();
+      await expect.element(page.getByRole('button', { name: 'Asked in a straight voice' })).toBeVisible();
+    });
+  });
 });
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/Menu.browser.test.ts`
Expected: FAIL: the three second-path tests.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/Menu.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/Menu.svelte b/apps/web/src/components/reading/Menu.svelte
index 446a9cb..b6b35a9 100644
--- a/apps/web/src/components/reading/Menu.svelte
+++ b/apps/web/src/components/reading/Menu.svelte
@@ -1,5 +1,5 @@
 <script lang="ts">
-import { tick } from 'svelte';
+import { type Snippet, tick } from 'svelte';
 import {
   MAX_TICKS,
   QUESTION_MAX,
@@ -44,6 +44,10 @@ type Props = {
   facts?: ReadonlyMap<string, readonly PromptFact[]>;
   /** The chosen questions, bound so the page's sky band can light what they read. */
   ticks?: TickId[];
+  /** A second path, the own key's, handed the menu's request to read when it asks (own-key comps decision 1). */
+  path?: Snippet<[() => ReadingRequest]>;
+  /** The second path leads the menu's foot, set before "Take it to a chat" (own-key comps decision 5). */
+  pathLeads?: boolean;
 };
 let {
   child,
@@ -56,6 +60,8 @@ let {
   ondownload,
   facts = new Map(),
   ticks = $bindable([]),
+  path,
+  pathLeads = false,
 }: Props = $props();
 const uid = $props.id();
 
@@ -177,6 +183,8 @@ async function download(): Promise<void> {
   <p class="note">This chart has been read here before, so the core is short and the parts you chose get more room.</p>
 {/if}
 
+{#if path && pathLeads}{@render path(request)}{/if}
+
 <section class="take" aria-labelledby="{uid}-take">
   <p class="label" id="{uid}-take">Take it to a chat</p>
   <p class="data-note">Nothing leaves this device until you paste it.</p>
@@ -206,6 +214,8 @@ async function download(): Promise<void> {
   {/if}
 </section>
 
+{#if path && !pathLeads}{@render path(request)}{/if}
+
 <style>
   h1 {
     outline: none;
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/Menu.browser.test.ts`
Expected: PASS on Chromium and WebKit. (42 tests in this run: 21 on each browser)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/Menu.browser.test.ts apps/web/src/components/reading/Menu.svelte; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/Menu.browser.test.ts apps/web/src/components/reading/Menu.svelte
git commit -m "feat(web): the menu takes a second path, after the chat path or before it" -m "Own-key comps decisions 1 and 5: the own-key section sits under Take it to a chat, and leads the menu's foot once a key is held; the menu hands it a way to read its request when it asks, so a reading is written from the choices as they are." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 6: The reading page writes a reading with the visitor's key

Spec §2.3 step 5 and §7, comps decisions 5 and 8 to 10. The page takes `keys` (a `KeyRing`) and `fetch` (a stand-in in tests), reads the last choice from its settings, and renders the own-key section as the menu's second path, leading when a key is held for it. `write` builds the prompt as Copy prompt does, sends it as the one user turn (plan 2a's `conversation`, `streamReply`), and draws the words into `WritingBook` at most once a frame; the foot holds the tally (`tallyLine`) and Stop. Written to its end, it is kept (`ownKeyRecord`) and opened. A reply that ends before a word goes back to the menu with its problem under Write my reading (Stop then says nothing). One stopped, cut short, refused or dropped waits on Keep it or Write it again (`endedLine`); one broken by a problem says it, then Write it again or Keep what came. Kept early, it is marked stopped early, and its line says where it ends. Another tab forgetting everything calls the reply off before this tab goes home (the page unloads, and its held keys with it). `writing.ts` gains `tallyLine` and `endedLine`, so their words are tested in node.

**Files:**
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Modify: `apps/web/src/lib/reading/own-key/writing.ts`
- Test: `apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts`, `apps/web/src/lib/reading/own-key/writing.test.ts`

**Interfaces:**
- Consumes: Tasks 1 to 5; plan 2a's `KeyRing`, `adapterFor`, `endpointFor`, `listModels`, `conversation`, `streamReply`, `Fetcher`, `problemWords`.
- Produces: `ReadingPage` props `keys?: KeyRing`, `fetch?: Fetcher`; `tallyLine(tally)`, `endedLine(reason, provider)` in `writing.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT, fakeEngine, NOW, profileOf, storeWith } from '../../lib/chart/testing';
import { KeyRing } from '../../lib/reading/own-key/keys';
import { announce } from '../../lib/storage/device';
import type { Profile, ProfileStore } from '../../lib/storage/profiles';
import ReadingPage from './ReadingPage.svelte';

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => {
      items.delete(key);
    },
    setItem: (key, value) => {
      items.set(key, String(value));
    },
  };
}

const READING = '# The Deer\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧. ';
const event = (name: string, data: unknown): string => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const words = (text: string): string =>
  event('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } });
const ENDED = `${event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } })}${event('message_stop', { type: 'message_stop' })}`;

/** A stand-in Anthropic: its models, and a reply streamed in these chunks, kept open after them when `holdOpen`. */
function anthropic(reply: { chunks?: string[]; holdOpen?: boolean; refuse?: number } = {}) {
  const asked: Request[] = [];
  /** The signal each reply was asked for with: the visitor's Stop, or the page's own when it goes. */
  const signals: (AbortSignal | null | undefined)[] = [];
  const fetcher = async (request: Request, init?: RequestInit): Promise<Response> => {
    asked.push(request);
    if (request.url.endsWith('/messages')) signals.push(init?.signal);
    if (request.url.endsWith('/models?limit=1000')) {
      return Response.json({
        data: [{ type: 'model', id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5', max_tokens: 128000 }],
      });
    }
    if (reply.refuse) {
      return Response.json(
        { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
        { status: reply.refuse },
      );
    }
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of reply.chunks ?? [words(READING), ENDED]) controller.enqueue(encoder.encode(chunk));
        if (!reply.holdOpen) controller.close();
        init?.signal?.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')));
      },
    });
    return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
  };
  return { fetcher, asked, signals };
}

async function openPage(
  profile: Profile,
  options: { fetch: ReturnType<typeof anthropic>['fetcher']; keys?: KeyRing; store?: ProfileStore },
) {
  const store = options.store ?? (await storeWith([profile]));
  const navigate = vi.fn();
  await render(ReadingPage, {
    openStore: async () => store,
    engine: fakeEngine(),
    engineVersion: EXACT.engine.version,
    now: () => NOW,
    still: true,
    hash: () => `#${profile.id}`,
    afterLoad: async () => {},
    copyText: async () => {},
    printPage: vi.fn(),
    navigate,
    download: vi.fn(),
    reload: vi.fn(),
    replaceHash: vi.fn(),
    timeZone: 'UTC',
    keys: options.keys ?? new KeyRing(memoryStorage()),
    fetch: options.fetch,
  });
  return { store, navigate };
}

const copyButton = () => page.getByRole('button', { name: 'Copy prompt' });
const write = () => page.getByRole('button', { name: 'Write my reading' });

/** Chooses Anthropic, pastes a key, and waits for its models, as a visitor does before writing. */
async function withAKey(): Promise<void> {
  await expect.element(copyButton()).toBeEnabled();
  await page.getByRole('button', { name: 'Anthropic', exact: true }).click();
  await page.getByLabelText('Your Anthropic key').fill('sk-ant-api03-test');
  await expect.element(page.getByRole('button', { name: /^Model: Claude Opus 5\.5/ })).toBeVisible();
}

describe('the reading page, with your own key', () => {
  it("turns Copy prompt quiet once a key's models are listed, Write my reading taking the Ember", async () => {
    const profile = profileOf(EXACT);
    await openPage(profile, { fetch: anthropic().fetcher });
    await withAKey();
    await expect.element(copyButton()).not.toHaveClass('go');
    await expect.element(write()).toHaveClass('go');
  });

  it('writes the reading with the key, the prompt as the one user turn, and keeps it as written by the model', async () => {
    // #given a profile and a stand-in Anthropic that streams a short reading
    const profile = profileOf(EXACT);
    const provider = anthropic();
    const { store } = await openPage(profile, { fetch: provider.fetcher });
    await withAKey();
    // #when the visitor writes it
    await write().click();
    // #then the reading is kept and opened, written with the key from the prompt yuhd made
    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
    const [kept] = (await store.readings(profile.id)).filter((r) => r.state === 'kept');
    const sent = await provider.asked
      .find((r) => r.url.endsWith('/messages'))
      ?.clone()
      .json();
    expect([
      kept?.source,
      kept?.stoppedEarly,
      kept?.text,
      sent?.messages.length,
      sent?.messages[0].content === kept?.prompt,
    ]).toEqual([{ path: 'own-key', provider: 'anthropic', model: 'claude-opus-5-5' }, false, READING, 1, true]);
  });

  it('fills the book as the words arrive, with the tally and Stop at its foot', async () => {
    const profile = profileOf(EXACT);
    await openPage(profile, { fetch: anthropic({ chunks: [words(READING)], holdOpen: true }).fetcher });
    await withAKey();
    await write().click();
    await expect.element(page.getByText('Being written by Claude Opus 5.5, with your Anthropic key.')).toBeVisible();
    await expect.element(page.getByText(/7 words · 1 mark · all in your chart/)).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
  });

  it('stops when asked, and keeps what came, marked stopped early', async () => {
    // #given a reading still being written
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile, {
      fetch: anthropic({ chunks: [words(READING)], holdOpen: true }).fetcher,
    });
    await withAKey();
    await write().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    // #when the visitor stops it and keeps it
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect.element(page.getByText('Stopped early. Keep it as it is, or write it again.')).toBeVisible();
    await page.getByRole('button', { name: 'Keep it' }).click();
    // #then it is kept as it was, marked stopped early, and its line says so
    await expect.element(page.getByText(/Stopped early: it ends partway through “The core”\./)).toBeVisible();
    const [kept] = (await store.readings(profile.id)).filter((r) => r.state === 'kept');
    expect([kept?.stoppedEarly, kept?.text]).toEqual([true, READING]);
  });

  it('takes the visitor back to the menu with the problem said, when the provider refuses before a word', async () => {
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile, { fetch: anthropic({ refuse: 401 }).fetcher });
    await withAKey();
    await write().click();
    await expect.element(page.getByText(/^Anthropic didn’t accept this key\./)).toBeVisible();
    expect((await store.readings(profile.id)).filter((r) => r.state === 'kept')).toEqual([]);
  });

  it('keeps the words that came before a stream broke, when the visitor keeps what came', async () => {
    // #given a reply that breaks after its first words, the provider overloaded
    const broke = event('error', { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } });
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile, { fetch: anthropic({ chunks: [words(READING), broke] }).fetcher });
    await withAKey();
    await write().click();
    // #then the problem is said under the words, and keeping them keeps them marked stopped early
    await expect.element(page.getByText('Anthropic couldn’t answer just now. Try again in a minute.')).toBeVisible();
    await page.getByRole('button', { name: 'Keep what came' }).click();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
    const [kept] = (await store.readings(profile.id)).filter((r) => r.state === 'kept');
    expect(kept?.stoppedEarly).toBe(true);
  });

  it('stops the reading and goes home when another tab forgets everything', async () => {
    // #given a reading still being written
    const profile = profileOf(EXACT);
    const provider = anthropic({ chunks: [words(READING)], holdOpen: true });
    const { navigate } = await openPage(profile, { fetch: provider.fetcher });
    await withAKey();
    await write().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    // #when another tab forgets everything
    announce({ type: 'forgotten' });
    // #then this tab goes home, and the reply's request was called off
    await expect.poll(() => navigate.mock.calls).toEqual([['/#forgotten']]);
    expect(provider.signals.at(-1)?.aborted).toBe(true);
  });

  it("leads the menu's foot on a later visit with the key remembered and the model last chosen", async () => {
    // #given a key remembered on this device, and the choice made last time
    const profile = profileOf(EXACT);
    const storage = memoryStorage();
    new KeyRing(storage).remember('anthropic', 'sk-ant-api03-test');
    const store = await storeWith([profile]);
    await store.setSetting('ownKey', { preset: 'anthropic', model: 'claude-opus-5-5' });
    // #when the page opens
    await openPage(profile, { fetch: anthropic().fetcher, keys: new KeyRing(storage), store });
    // #then it leads with the key, and its Write my reading is the Ember
    await expect.element(page.getByText('Write it with your key')).toBeVisible();
    await expect.element(page.getByText('Anthropic · Claude Opus 5.5')).toBeVisible();
    await expect.element(write()).toHaveClass('go');
  });
});
```

`apps/web/src/lib/reading/own-key/writing.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/own-key/writing.test.ts b/apps/web/src/lib/reading/own-key/writing.test.ts
index 4141e8f..d9a1bc9 100644
--- a/apps/web/src/lib/reading/own-key/writing.test.ts
+++ b/apps/web/src/lib/reading/own-key/writing.test.ts
@@ -1,6 +1,6 @@
 import { describe, expect, it } from 'vitest';
 import type { ReplyPart } from './adapter.ts';
-import { NOT_YET, plannedPages, shownText, writingTally, written } from './writing.ts';
+import { endedLine, NOT_YET, plannedPages, shownText, tallyLine, writingTally, written } from './writing.ts';
 
 const replay = (parts: readonly ReplyPart[]) => parts.reduce(written, NOT_YET);
 
@@ -69,3 +69,33 @@ describe('plannedPages', () => {
     ]);
   });
 });
+
+describe('tallyLine', () => {
+  it('says the words and marks so far, and that every mark is in the chart, as the foot shows it', () => {
+    expect([
+      tallyLine({ words: 7, count: { total: 1, found: 1, notInChart: 0, malformed: 0 } }),
+      tallyLine({ words: 312, count: { total: 24, found: 22, notInChart: 1, malformed: 1 } }),
+      tallyLine({ words: 0, count: { total: 0, found: 0, notInChart: 0, malformed: 0 } }),
+    ]).toEqual([
+      '7 words · 1 mark · all in your chart',
+      '312 words · 24 marks · 22 in your chart · 1 not found · 1 not readable',
+      'Waiting for its first words',
+    ]);
+  });
+});
+
+describe('endedLine', () => {
+  it('says how a reading that ended before its end ended, and what the visitor can do', () => {
+    expect([
+      endedLine('stopped', 'Anthropic'),
+      endedLine('cut-short', 'Anthropic'),
+      endedLine('refused', 'Anthropic'),
+      endedLine('dropped', 'Anthropic'),
+    ]).toEqual([
+      'Stopped early. Keep it as it is, or write it again.',
+      'It ran out of room before its end. Keep it as it is, or write it again.',
+      'Anthropic stopped it partway. Keep it as it is, or write it again.',
+      'The connection closed before it finished. Keep it as it is, or write it again.',
+    ]);
+  });
+});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/writing.test.ts && pnpm exec vitest run --project browser src/components/reading/ReadingPage.own-key.browser.test.ts`
Expected: FAIL: `tallyLine` and `endedLine` aren't exported; the `&&` stops there. Run alone, every page test fails too: the page has no own-key path yet.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index 9137cc1..d94f16c 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -20,6 +20,21 @@ import { chartLight, type Frontis, frontispieces } from '../../lib/reading/front
 import { type Block, parseReading } from '../../lib/reading/markdown';
 import { ageOn, CHILD_UNDER, localDate, type ReadingRequest, type TickId, VOICES } from '../../lib/reading/menu';
 import { type Place, placeNow, promptFacts, readingFacts } from '../../lib/reading/notes';
+import { type OwnKeyChoice, ownKeyChoice } from '../../lib/reading/own-key/choice';
+import { KeyRing } from '../../lib/reading/own-key/keys';
+import { adapterFor, endpointFor, listModels } from '../../lib/reading/own-key/models';
+import { type Problem, problemWords } from '../../lib/reading/own-key/problems';
+import { conversation, type Fetcher, streamReply } from '../../lib/reading/own-key/reply';
+import {
+  endedLine,
+  NOT_YET,
+  plannedPages,
+  shownText,
+  tallyLine,
+  type Writing,
+  writingTally,
+  written,
+} from '../../lib/reading/own-key/writing';
 import { buildPrompt } from '../../lib/reading/prompt';
 import { whatItReads } from '../../lib/reading/reads';
 import { type ReadingChart, readingChart } from '../../lib/reading/rebuild';
@@ -29,6 +44,7 @@ import {
   type CheckedPaste,
   checkPaste,
   earlierLines,
+  ownKeyRecord,
   type PromptMade,
   pastedRecord,
   waitingRecord,
@@ -56,6 +72,7 @@ import FrontisThen from './FrontisThen.svelte';
 import FrontisYear from './FrontisYear.svelte';
 import Keepsake from './Keepsake.svelte';
 import Menu from './Menu.svelte';
+import OwnKey, { type WriteAsked } from './OwnKey.svelte';
 import PasteBack from './PasteBack.svelte';
 import ReadingBand from './ReadingBand.svelte';
 import ReadingBook from './ReadingBook.svelte';
@@ -63,6 +80,7 @@ import ReadingBraid from './ReadingBraid.svelte';
 import ReadingConstellation from './ReadingConstellation.svelte';
 import ReadingThreads from './ReadingThreads.svelte';
 import { readingZip } from './reading-zip';
+import WritingBook from './WritingBook.svelte';
 
 /**
  * `/reading#<profile-id>` (spec §3): a profile's readings as a book, a new reading's menu and copy path, and paste-back.
@@ -87,6 +105,10 @@ type Props = {
   replaceHash?: (hash: string) => void;
   /** The visitor's time zone: the prompt's dates and today are theirs. */
   timeZone?: string;
+  /** The keys this visit holds, and those remembered on this device (spec §7). */
+  keys?: KeyRing;
+  /** Reaches the providers: the browser's own fetch, a stand-in in tests. */
+  fetch?: Fetcher;
 };
 
 /** The engine's downloads start after the page has loaded, so they never compete with its first paint. */
@@ -114,6 +136,8 @@ let {
   reload = () => location.reload(),
   replaceHash = (fragment: string) => history.replaceState(history.state, '', fragment),
   timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
+  keys = new KeyRing(),
+  fetch: fetcher = (request: Request, init?: RequestInit) => globalThis.fetch(request, init),
 }: Props = $props();
 
 const CHECKING = "Checking this reading's tags on this device…";
@@ -161,6 +185,25 @@ const ownCharts = new Map<string, Promise<ReadingChart | null>>();
 let held = $state.raw<ReadingRecord[]>([]);
 let book = $state<ReturnType<typeof ReadingBook> | null>(null);
 let forgotten = false;
+/** A reading being written with the visitor's key: what it was asked with, its words so far, and its Stop. */
+type Asking = {
+  asked: WriteAsked;
+  request: ReadingRequest;
+  prompt: string;
+  made: PromptMade;
+  state: Writing;
+  stop: AbortController;
+};
+let asking = $state.raw<Asking | null>(null);
+let writingPage = $state(0);
+/** The provider and model last chosen on this device, so the next visit starts from them. */
+let ownChoice = $state.raw<OwnKeyChoice | null>(null);
+/** A key's models are listed, so Write my reading has the Ember and Copy prompt turns quiet (comps decision 5). */
+let ownReady = $state(false);
+/** What went wrong before a reading's first word, shown under Write my reading. */
+let ownProblem = $state.raw<Problem | null>(null);
+/** A key is held for the last choice: the own-key section leads the menu's foot. */
+let keyLeads = $state(false);
 
 const today = $derived(localDate(now(), timeZone));
 const age = $derived(profile ? ageOn(profile.details.date, today) : 0);
@@ -203,6 +246,14 @@ const openFacts = $derived(
     ? readingFacts(openPrompt, chartPrompt, foundIn(openBook.pages.flatMap((p) => p.blocks)))
     : new Map(),
 );
+const writingIds = $derived(asking ? new Set(asking.made.ids) : new Set<string>());
+const writingBook = $derived(asking ? bookOf(parseReading(shownText(asking.state.text), writingIds)) : null);
+const writingLive = $derived(asking !== null && asking.state.ended === null && asking.state.problem === null);
+const writingFacts = $derived(
+  asking && writingBook
+    ? readingFacts(asking.prompt, chartPrompt, foundIn(writingBook.pages.flatMap((p) => p.blocks)))
+    : new Map(),
+);
 /** Today's chart as the prompt words it, for what the menu's questions will read. */
 const chartFacts = $derived(promptFacts(chartPrompt));
 /**
@@ -251,7 +302,16 @@ function href(id: string): string {
 
 function subFor(record: ReadingRecord): string {
   const voice = record.request ? `${VOICES[record.request.voice].label.toLowerCase()} ` : '';
-  return `A ${voice}reading of ${name}'s birth moment, kept ${keptOn(record)}.`;
+  const line = `A ${voice}reading of ${name}'s birth moment, kept ${keptOn(record)}.`;
+  const last = openBook?.pages.at(-1)?.title;
+  return record.stoppedEarly && last ? `${line} Stopped early: it ends partway through “${last}”.` : line;
+}
+
+/** The line under a reading being written: what writes it, with whose key (comps decision 8). */
+function writingLine(current: Asking): string {
+  const { preset, model } = current.asked;
+  const by = preset.local ? `with ${preset.name} on this computer` : `with your ${preset.name} key`;
+  return `${writingLive ? 'Being written' : 'Written'} by ${model.name}, ${by}.`;
 }
 
 function openReading(id: string, note: string | null = null): void {
@@ -296,6 +356,8 @@ async function load(): Promise<void> {
     const target = chartTarget(hash());
     found = target.kind === 'profile' ? ((await source.get(target.id)) ?? null) : await activeProfile(source);
     if (found) list = await source.readings(found.id);
+    ownChoice = ownKeyChoice(await source.setting('ownKey'));
+    keyLeads = ownChoice !== null && keys.key(ownChoice.preset) !== undefined;
   } catch (error) {
     console.error('yuhd: the profiles on this device could not be read', error);
     status = 'unreadable';
@@ -551,6 +613,85 @@ async function keep(text: string, answering: ReadingRecord | null): Promise<void
   await focusTitle();
 }
 
+/**
+ * Writes a reading with the visitor's key (spec §2.3 step 5): the prompt as the one user turn, its words streamed into
+ * the book as they arrive, drawn at most once a frame. Written to its end, it is kept; a reply that ends before a word
+ * goes back to the menu with what went wrong; one that ends early waits on the visitor's Keep it or Write it again.
+ */
+async function write(asked: WriteAsked, request: ReadingRequest): Promise<void> {
+  const from = made();
+  if (!from || !profile || forgotten) return;
+  asking?.stop.abort();
+  const prompt = promptFor(profile, from, request);
+  const stop = new AbortController();
+  ownProblem = null;
+  keyLeads = true;
+  writingPage = 0;
+  asking = { asked, request, prompt, made: from, state: NOT_YET, stop };
+  await focusTitle();
+  let state = NOT_YET;
+  let frame = 0;
+  const show = (): void => {
+    frame = 0;
+    if (asking?.stop === stop) asking = { ...asking, state };
+  };
+  const endpoint = endpointFor(asked.preset, asked.key);
+  const options = { signal: stop.signal, fetch: fetcher };
+  for await (const part of streamReply(
+    adapterFor(asked.preset),
+    endpoint,
+    asked.model,
+    conversation(prompt),
+    options,
+  )) {
+    if (asking?.stop !== stop) return;
+    state = written(state, part);
+    if (!frame) frame = requestAnimationFrame(show);
+  }
+  cancelAnimationFrame(frame);
+  if (asking?.stop !== stop) return;
+  asking = { ...asking, state };
+  if (state.ended === 'done') await keepWritten();
+  else if (shownText(state.text).trim() === '') {
+    asking = null;
+    if (state.ended !== 'stopped') ownProblem = state.problem ?? { kind: 'unavailable', said: null };
+    await focusTitle();
+  }
+}
+
+/** Keeps the reading as it was written, marked stopped early unless it was written to its end (spec §7). */
+async function keepWritten(): Promise<void> {
+  const current = asking;
+  if (!current) return;
+  const source = { path: 'own-key', provider: current.asked.preset.id, model: current.asked.model.id } as const;
+  const options = { stoppedEarly: current.state.ended !== 'done', now: now() };
+  const record = ownKeyRecord(
+    current.made,
+    current.request,
+    current.prompt,
+    shownText(current.state.text),
+    source,
+    options,
+  );
+  await save(record);
+  asking = null;
+  openReading(record.id, KEPT_NOTE);
+  await focusTitle();
+}
+
+function writeAgain(): void {
+  if (asking) void write(asking.asked, asking.request);
+}
+
+async function chooseOwn(choice: OwnKeyChoice): Promise<void> {
+  ownChoice = choice;
+  try {
+    await store?.setSetting('ownKey', choice);
+  } catch (error) {
+    console.warn('yuhd: the provider and model chosen could not be kept for the next visit', error);
+  }
+}
+
 async function remove(record: ReadingRecord): Promise<void> {
   if (forgotten || !store || !profile) return;
   try {
@@ -645,6 +786,7 @@ onMount(() => {
     }
     // Forgetting everything is a promise: this tab goes home, and never writes a reading it held back.
     forgotten = true;
+    asking?.stop.abort();
     navigate('/#forgotten');
   });
   void load();
@@ -694,6 +836,51 @@ onMount(() => {
   {/if}
 {/snippet}
 
+{#snippet ownPath(request: () => ReadingRequest)}
+  <OwnKey
+    ring={keys}
+    choice={ownChoice}
+    list={(preset, key, signal) => listModels(preset, key, { fetch: fetcher, signal })}
+    {ready}
+    leading={keyLeads}
+    problem={ownProblem}
+    onready={(ready) => (ownReady = ready)}
+    onwrite={(asked) => void write(asked, request())}
+    onchoose={(choice) => void chooseOwn(choice)}
+  />
+{/snippet}
+
+{#snippet writingFoot()}
+  {#if asking}
+    {@const state = asking.state}
+    {#if writingLive}
+      <div class="own-foot live">
+        <span class="tally">{tallyLine(writingTally(state.text, writingIds))}</span>
+        <button type="button" class="stop" onclick={() => asking?.stop.abort()}><i aria-hidden="true"></i>Stop</button>
+      </div>
+    {:else if state.problem}
+      <div class="own-foot">
+        <div class="foot-problem" role="alert">
+          <p>{problemWords(state.problem, asking.asked.preset, asking.asked.model.id)}</p>
+          <p class="then">What it wrote before it stopped is here: keep it, or write it again.</p>
+        </div>
+        <div class="ended-actions">
+          <button type="button" class="go" onclick={writeAgain}>Write it again</button>
+          <button type="button" class="quiet" onclick={() => void keepWritten()}>Keep what came</button>
+        </div>
+      </div>
+    {:else if state.ended && state.ended !== 'done'}
+      <div class="own-foot">
+        <p class="ended">{endedLine(state.ended, asking.asked.preset.name)}</p>
+        <div class="ended-actions">
+          <button type="button" class="go" onclick={() => void keepWritten()}>Keep it</button>
+          <button type="button" class="quiet" onclick={writeAgain}>Write it again</button>
+        </div>
+      </div>
+    {/if}
+  {/if}
+{/snippet}
+
 <svelte:window bind:innerWidth={view} />
 
 <a class="skip" href="#reading-page">Skip to the page</a>
@@ -734,15 +921,23 @@ onMount(() => {
   {:else}
     <div class="book">
       <Contents
-        pages={openBook ? pageTitles(openBook.pages) : []}
-        current={page}
+        pages={asking && writingBook
+          ? writingBook.pages.map((p, i) => p.title ?? (i === 0 ? 'Opening' : `Page ${i + 1}`))
+          : openBook
+            ? pageTitles(openBook.pages)
+            : []}
+        coming={asking && writingBook ? plannedPages(asking.request).slice(Math.max(1, writingBook.pages.length)) : []}
+        current={asking ? writingPage : page}
         {visited}
         earlier={earlierLines(
           kept.filter((r) => r.id !== open?.id),
           timeZone,
         )}
-        onMenu={!open}
-        onturn={(to) => void book?.turn(to)}
+        onMenu={!open && !asking}
+        onturn={(to) => {
+          if (asking) writingPage = to;
+          else void book?.turn(to);
+        }}
         onopen={(id) => {
           openReading(id);
           void focusTitle();
@@ -757,7 +952,20 @@ onMount(() => {
           <EngineFailure title="Your charts couldn't be worked out." message={failure} keeps={store?.persistent ?? true} onretry={retry} />
         {/if}
         {#if trouble}<p class="trouble" role="alert">{trouble}</p>{/if}
-        {#if open && openBook}
+        {#if asking && writingBook}
+          <WritingBook
+            title={writingBook.title ?? 'Your reading'}
+            sub={writingLine(asking)}
+            pages={writingBook.pages}
+            writing={writingLive}
+            foot={writingFoot}
+            bind:page={writingPage}
+            facts={writingFacts}
+            {place}
+            {href}
+            {still}
+          />
+        {:else if open && openBook}
           {#key open.id}
             <div class="gutter"><ReadingBraid redraw={page} phone={view < PHONE_MAX_WIDTH} /></div>
             <ReadingBook
@@ -783,11 +991,13 @@ onMount(() => {
             rough={profile ? !profile.input.time.known : false}
             returning={kept.length > 0}
             {ready}
-            quiet={pasted}
+            quiet={pasted || ownReady}
             oncopy={copy}
             ondownload={downloadPrompt}
             facts={chartFacts}
             bind:ticks={menuTicks}
+            path={ownPath}
+            pathLeads={keyLeads}
           />
           <PasteBack
             {waiting}
@@ -1017,4 +1227,113 @@ onMount(() => {
       width: 22px;
     }
   }
+
+  /* The writing book's foot (own-key comps decisions 8-10): the tally and Stop, or how it ended and what to do. */
+  .own-foot {
+    display: flex;
+    flex-wrap: wrap;
+    gap: 12px 24px;
+    align-items: center;
+    justify-content: space-between;
+    margin-top: 40px;
+    padding: 16px 0 0;
+    border-top: 1px solid rgb(241 234 217 / 0.1);
+  }
+
+  .tally {
+    font: 520 14px var(--face-caps);
+    letter-spacing: 0.12em;
+    text-transform: lowercase;
+    color: var(--ink-2);
+  }
+
+  .stop {
+    display: inline-flex;
+    gap: 10px;
+    align-items: center;
+    padding: 8px 0;
+    border: 0;
+    background: none;
+    font: inherit;
+    font-size: 18px;
+    color: var(--ink);
+    cursor: pointer;
+  }
+
+  .stop i {
+    width: 10px;
+    height: 10px;
+    border: 1px solid currentcolor;
+    border-radius: 2px;
+  }
+
+  .stop:hover i {
+    background: currentcolor;
+  }
+
+  .ended,
+  .foot-problem {
+    max-width: 46ch;
+    margin: 0;
+    font-size: 17px;
+    line-height: 1.5;
+  }
+
+  .ended {
+    font-style: italic;
+    color: var(--ink-2);
+  }
+
+  .foot-problem {
+    color: var(--error);
+  }
+
+  .foot-problem p {
+    margin: 0;
+  }
+
+  .foot-problem .then {
+    margin-top: 6px;
+    font-size: 16px;
+    color: var(--ink-2);
+  }
+
+  .ended-actions {
+    display: flex;
+    flex-wrap: wrap;
+    gap: 14px 26px;
+    align-items: center;
+  }
+
+  .ended-actions .quiet {
+    padding: 0;
+    border: 0;
+    background: none;
+    font: inherit;
+    font-size: 19px;
+    color: inherit;
+    text-decoration: underline;
+    text-decoration-color: var(--ink-4);
+    text-underline-offset: 0.22em;
+    cursor: pointer;
+  }
+
+  /* On a phone the foot stays at the screen's bottom while it writes, solid behind its words. */
+  @media (max-width: 859px) {
+    .own-foot.live {
+      position: sticky;
+      bottom: 0;
+      flex-wrap: nowrap;
+      gap: 16px;
+      margin-inline: calc(var(--gutter) * -1);
+      padding: 30px var(--gutter) calc(12px + env(safe-area-inset-bottom));
+      border-top: 0;
+      background: linear-gradient(180deg, rgb(5 5 7 / 0) 0, var(--ground) 22px);
+    }
+
+    .own-foot.live .tally {
+      font-size: 12px;
+      letter-spacing: 0.1em;
+    }
+  }
 </style>
```

`apps/web/src/lib/reading/own-key/writing.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/own-key/writing.ts b/apps/web/src/lib/reading/own-key/writing.ts
index fe6468a..7d21e52 100644
--- a/apps/web/src/lib/reading/own-key/writing.ts
+++ b/apps/web/src/lib/reading/own-key/writing.ts
@@ -40,3 +40,30 @@ export function plannedPages(request: ReadingRequest): string[] {
     ...(request.question.trim() ? ['Your question'] : []),
   ];
 }
+
+/** The foot's tally in words: "312 words · 24 marks · all in your chart", or what isn't, as the paste summary says it. */
+export function tallyLine({ words, count }: { words: number; count: CitationCount }): string {
+  if (words === 0 && count.total === 0) return 'Waiting for its first words';
+  const parts = [
+    `${words} ${words === 1 ? 'word' : 'words'}`,
+    `${count.total} ${count.total === 1 ? 'mark' : 'marks'}`,
+  ];
+  if (count.notInChart === 0 && count.malformed === 0) return [...parts, 'all in your chart'].join(' · ');
+  return [
+    ...parts,
+    `${count.found} in your chart`,
+    ...(count.notInChart > 0 ? [`${count.notInChart} not found`] : []),
+    ...(count.malformed > 0 ? [`${count.malformed} not readable`] : []),
+  ].join(' · ');
+}
+
+/** How a reading that ended before its end ended, for the foot (own-key comps decision 9). */
+export function endedLine(reason: Exclude<EndReason, 'done'>, provider: string): string {
+  const how = {
+    stopped: 'Stopped early.',
+    'cut-short': 'It ran out of room before its end.',
+    refused: `${provider} stopped it partway.`,
+    dropped: 'The connection closed before it finished.',
+  }[reason];
+  return `${how} Keep it as it is, or write it again.`;
+}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/writing.test.ts && pnpm exec vitest run --project browser src/components/reading/ReadingPage.own-key.browser.test.ts`
Expected: PASS, then PASS on Chromium and WebKit (9 tests in the node run, then 16 in the browser run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/own-key/writing.test.ts apps/web/src/lib/reading/own-key/writing.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/own-key/writing.test.ts apps/web/src/lib/reading/own-key/writing.ts
git commit -m "feat(web): the reading page writes a reading with the visitor's key" -m "Spec 2.3 step 5 and 7, own-key comps decisions 5 and 8 to 10: the prompt goes as the one user turn, and the book fills as the words arrive, drawn once a frame, with the tally and Stop at its foot; written to its end it is kept as written by the model. A refusal before a word goes back to the menu with the problem said; a reading stopped, cut short or broken waits on Keep it or Write it again, and is kept marked stopped early. Copy prompt turns quiet once a key is ready, the section leads on a later visit with a key remembered, and forgetting everything in another tab stops the reply." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 7: Connect OpenRouter, there and back

Spec §7: "'Connect OpenRouter' signs in with OAuth PKCE ... The returned key is kept like any other. The code comes back in the query string ... and is useless without the verifier held by the page." Connect starts plan 2a's `startSignIn` with the callback `<origin>/reading` and the visitor's Remember, and goes. The sign-in returns to `/reading?code=…` with no `#`; before it loads, the page trades the code (`finishSignIn`), holds or remembers the key as the visitor asked before leaving, puts `/reading#<profile>` in the address with no code (the profile the sign-in left from), and opens the section on OpenRouter, leading, on the model last chosen there or its first. A code this tab never asked for is said so, and nothing is sent. The sign-in's pending state now carries `remember`. A tab that can keep nothing for itself is told to paste a key instead.

**Files:**
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Modify: `apps/web/src/lib/reading/own-key/openrouter.ts`
- Test: `apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts`, `apps/web/src/lib/reading/own-key/openrouter.test.ts`

**Interfaces:**
- Consumes: Task 4's `onconnect`; plan 2a's `startSignIn`, `finishSignIn`, `signInCode`.
- Produces: `ReadingPage` prop `search?: () => string`; `SignInOptions.remember`, `FinishedSignIn.remember` in `openrouter.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts b/apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts
index 36b6ea6..c68a8ef 100644
--- a/apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts
@@ -4,6 +4,7 @@ import { page } from 'vitest/browser';
 import { render } from 'vitest-browser-svelte';
 import { EXACT, fakeEngine, NOW, profileOf, storeWith } from '../../lib/chart/testing';
 import { KeyRing } from '../../lib/reading/own-key/keys';
+import { SIGN_IN_ITEM, startSignIn } from '../../lib/reading/own-key/openrouter';
 import { announce } from '../../lib/storage/device';
 import type { Profile, ProfileStore } from '../../lib/storage/profiles';
 import ReadingPage from './ReadingPage.svelte';
@@ -66,29 +67,37 @@ function anthropic(reply: { chunks?: string[]; holdOpen?: boolean; refuse?: numb
 
 async function openPage(
   profile: Profile,
-  options: { fetch: ReturnType<typeof anthropic>['fetcher']; keys?: KeyRing; store?: ProfileStore },
+  options: {
+    fetch: (request: Request, init?: RequestInit) => Promise<Response>;
+    keys?: KeyRing;
+    store?: ProfileStore;
+    search?: string;
+    hash?: string;
+  },
 ) {
   const store = options.store ?? (await storeWith([profile]));
   const navigate = vi.fn();
+  const replaceHash = vi.fn();
   await render(ReadingPage, {
     openStore: async () => store,
     engine: fakeEngine(),
     engineVersion: EXACT.engine.version,
     now: () => NOW,
     still: true,
-    hash: () => `#${profile.id}`,
+    hash: () => options.hash ?? `#${profile.id}`,
+    search: () => options.search ?? '',
     afterLoad: async () => {},
     copyText: async () => {},
     printPage: vi.fn(),
     navigate,
     download: vi.fn(),
     reload: vi.fn(),
-    replaceHash: vi.fn(),
+    replaceHash,
     timeZone: 'UTC',
     keys: options.keys ?? new KeyRing(memoryStorage()),
     fetch: options.fetch,
   });
-  return { store, navigate };
+  return { store, navigate, replaceHash };
 }
 
 const copyButton = () => page.getByRole('button', { name: 'Copy prompt' });
@@ -217,4 +226,73 @@ describe('the reading page, with your own key', () => {
     await expect.element(page.getByText('Anthropic · Claude Opus 5.5')).toBeVisible();
     await expect.element(write()).toHaveClass('go');
   });
+
+  describe('Connect OpenRouter', () => {
+    /** A stand-in OpenRouter: its key exchange, and its models. */
+    function openRouter() {
+      const asked: Request[] = [];
+      const fetcher = async (request: Request): Promise<Response> => {
+        asked.push(request);
+        if (request.url === 'https://openrouter.ai/api/v1/auth/keys') return Response.json({ key: 'sk-or-v1-new' });
+        if (request.url === 'https://openrouter.ai/api/v1/models') {
+          return Response.json({ data: [{ id: 'anthropic/claude-opus-5.5', name: 'Anthropic: Claude Opus 5.5' }] });
+        }
+        return new Response(null, { status: 404 });
+      };
+      return { fetcher, asked };
+    }
+
+    it("sends the visitor to OpenRouter's sign-in, coming back to this page, Remember carried", async () => {
+      // #given OpenRouter chosen, and Remember ticked
+      const profile = profileOf(EXACT);
+      const { navigate } = await openPage(profile, { fetch: openRouter().fetcher });
+      await expect.element(copyButton()).toBeEnabled();
+      await page.getByRole('button', { name: 'OpenRouter', exact: true }).click();
+      await page.getByRole('checkbox', { name: 'Remember on this device' }).click();
+      // #when the visitor connects
+      await page.getByRole('button', { name: 'Connect OpenRouter' }).click();
+      // #then they go to OpenRouter's sign-in, which comes back to /reading, this profile and Remember kept for the return
+      await expect.poll(() => navigate.mock.calls.length).toBe(1);
+      const address = new URL(String(navigate.mock.calls[0]?.[0]));
+      const pending = JSON.parse(sessionStorage.getItem(SIGN_IN_ITEM) ?? '{}');
+      sessionStorage.removeItem(SIGN_IN_ITEM);
+      expect([address.origin, address.searchParams.get('callback_url'), pending.profileId, pending.remember]).toEqual([
+        'https://openrouter.ai',
+        `${location.origin}/reading`,
+        profile.id,
+        true,
+      ]);
+    });
+
+    it("comes back with a key: holds it, opens the profile it left from, and leads with OpenRouter's models", async () => {
+      // #given a sign-in started from this profile, and OpenRouter sending the visitor back with a code and no # in the address
+      const profile = profileOf(EXACT);
+      await startSignIn(profile.id, `${location.origin}/reading`);
+      const keys = new KeyRing(memoryStorage());
+      const { replaceHash } = await openPage(profile, {
+        fetch: openRouter().fetcher,
+        keys,
+        search: '?code=abc-123',
+        hash: '',
+      });
+      // #then the key is held for the visit, the address names the profile and no code, and the section leads with the key
+      await expect.element(page.getByText('OpenRouter · Anthropic: Claude Opus 5.5')).toBeVisible();
+      expect([keys.key('openrouter'), keys.isRemembered('openrouter'), replaceHash.mock.calls[0]]).toEqual([
+        'sk-or-v1-new',
+        false,
+        [`/reading#${profile.id}`],
+      ]);
+    });
+
+    it('says so, and sends nothing, for a code this tab never asked for', async () => {
+      const profile = profileOf(EXACT);
+      const provider = openRouter();
+      const { replaceHash } = await openPage(profile, { fetch: provider.fetcher, search: '?code=abc-123' });
+      await expect.element(page.getByText('This sign-in didn’t start here. Connect OpenRouter again.')).toBeVisible();
+      expect([provider.asked.filter((r) => r.url.endsWith('/auth/keys')), replaceHash.mock.calls[0]]).toEqual([
+        [],
+        [`/reading#${profile.id}`],
+      ]);
+    });
+  });
 });
```

`apps/web/src/lib/reading/own-key/openrouter.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/own-key/openrouter.test.ts b/apps/web/src/lib/reading/own-key/openrouter.test.ts
index 7a44959..fe4b26c 100644
--- a/apps/web/src/lib/reading/own-key/openrouter.test.ts
+++ b/apps/web/src/lib/reading/own-key/openrouter.test.ts
@@ -82,6 +82,20 @@ describe('startSignIn without a place to keep the verifier', () => {
   });
 });
 
+describe('Remember on this device, across the trip', () => {
+  it("carries the visitor's Remember to OpenRouter and back, so the key comes home as they asked", async () => {
+    const storage = memoryStorage();
+    await startSignIn(PROFILE, CALLBACK, { storage, remember: true });
+    const fetcher = async (): Promise<Response> => Response.json({ key: 'sk-or-v1-new' });
+    expect(await finishSignIn('abc-123', { storage, fetch: fetcher })).toEqual({
+      ok: true,
+      key: 'sk-or-v1-new',
+      profileId: PROFILE,
+      remember: true,
+    });
+  });
+});
+
 describe('signInCode', () => {
   it("reads the code OpenRouter's sign-in returns in the address, and nothing else", () => {
     expect([signInCode('?code=abc-123'), signInCode(''), signInCode('?other=1')]).toEqual(['abc-123', null, null]);
@@ -107,7 +121,7 @@ describe('finishSignIn', () => {
     const finished = await finishSignIn('abc-123', { storage, fetch: fetcher });
     // #then the code is traded for the key, for the profile the sign-in started from
     expect([finished, sent[0]?.method, sent[0]?.url, await sent[0]?.json(), storage.getItem(SIGN_IN_ITEM)]).toEqual([
-      { ok: true, key: 'sk-or-v1-new', profileId: PROFILE },
+      { ok: true, key: 'sk-or-v1-new', profileId: PROFILE, remember: false },
       'POST',
       OPENROUTER_KEYS,
       { code: 'abc-123', code_verifier: verifier, code_challenge_method: 'S256' },
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/openrouter.test.ts && pnpm exec vitest run --project browser src/components/reading/ReadingPage.own-key.browser.test.ts`
Expected: FAIL: the Remember-across-the-trip test; the `&&` stops there. Run alone, the three sign-in page tests fail too.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index d94f16c..17f8683 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -23,6 +23,7 @@ import { type Place, placeNow, promptFacts, readingFacts } from '../../lib/readi
 import { type OwnKeyChoice, ownKeyChoice } from '../../lib/reading/own-key/choice';
 import { KeyRing } from '../../lib/reading/own-key/keys';
 import { adapterFor, endpointFor, listModels } from '../../lib/reading/own-key/models';
+import { finishSignIn, signInCode, startSignIn } from '../../lib/reading/own-key/openrouter';
 import { type Problem, problemWords } from '../../lib/reading/own-key/problems';
 import { conversation, type Fetcher, streamReply } from '../../lib/reading/own-key/reply';
 import {
@@ -109,6 +110,8 @@ type Props = {
   keys?: KeyRing;
   /** Reaches the providers: the browser's own fetch, a stand-in in tests. */
   fetch?: Fetcher;
+  /** The address's query: OpenRouter's sign-in comes back with its code there. */
+  search?: () => string;
 };
 
 /** The engine's downloads start after the page has loaded, so they never compete with its first paint. */
@@ -138,6 +141,7 @@ let {
   timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
   keys = new KeyRing(),
   fetch: fetcher = (request: Request, init?: RequestInit) => globalThis.fetch(request, init),
+  search = () => location.search,
 }: Props = $props();
 
 const CHECKING = "Checking this reading's tags on this device…";
@@ -345,8 +349,40 @@ async function activeProfile(source: ProfileStore): Promise<Profile | null> {
   return id ? ((await source.get(id)) ?? null) : null;
 }
 
+/**
+ * Back from OpenRouter's sign-in (spec §7): its code traded for the visitor's key, held or remembered as they asked,
+ * and the code taken out of the address, which names the profile the sign-in left from. The profile to open, if any.
+ */
+async function backFromSignIn(): Promise<string | null> {
+  const code = signInCode(search());
+  if (code === null) return null;
+  const finished = await finishSignIn(code, { fetch: (request) => fetcher(request) });
+  if (!finished.ok) {
+    trouble = finished.problem;
+    replaceHash(`/reading${hash()}`);
+    return null;
+  }
+  if (finished.remember) keys.remember('openrouter', finished.key);
+  else keys.hold('openrouter', finished.key);
+  replaceHash(`/reading#${finished.profileId}`);
+  return finished.profileId;
+}
+
+/** Connect OpenRouter: off to its sign-in, which comes back to this page with a code for this profile's key. */
+async function connect(remember: boolean): Promise<void> {
+  if (!profile) return;
+  try {
+    navigate(await startSignIn(profile.id, `${location.origin}/reading`, { remember }));
+  } catch (error) {
+    console.warn('yuhd: the OpenRouter sign-in could not start', error);
+    trouble =
+      "This browser keeps nothing for the tab, so OpenRouter's sign-in couldn't come back here. Paste an OpenRouter key instead.";
+  }
+}
+
 async function load(): Promise<void> {
   status = 'loading';
+  const signedIn = await backFromSignIn();
   let source: ProfileStore;
   let found: Profile | null;
   let list: ReadingRecord[] = [];
@@ -354,9 +390,14 @@ async function load(): Promise<void> {
     source = store ?? (await openStore());
     store = source;
     const target = chartTarget(hash());
-    found = target.kind === 'profile' ? ((await source.get(target.id)) ?? null) : await activeProfile(source);
+    const wanted = signedIn ?? (target.kind === 'profile' ? target.id : null);
+    found = wanted ? ((await source.get(wanted)) ?? null) : await activeProfile(source);
     if (found) list = await source.readings(found.id);
-    ownChoice = ownKeyChoice(await source.setting('ownKey'));
+    const stored = ownKeyChoice(await source.setting('ownKey'));
+    // Back from the sign-in, the section opens on OpenRouter, on the model last chosen there or its first.
+    ownChoice = signedIn
+      ? { preset: 'openrouter', model: stored?.preset === 'openrouter' ? stored.model : '' }
+      : stored;
     keyLeads = ownChoice !== null && keys.key(ownChoice.preset) !== undefined;
   } catch (error) {
     console.error('yuhd: the profiles on this device could not be read', error);
@@ -846,6 +887,7 @@ onMount(() => {
     problem={ownProblem}
     onready={(ready) => (ownReady = ready)}
     onwrite={(asked) => void write(asked, request())}
+    onconnect={(remember) => void connect(remember)}
     onchoose={(choice) => void chooseOwn(choice)}
   />
 {/snippet}
```

`apps/web/src/lib/reading/own-key/openrouter.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/own-key/openrouter.ts b/apps/web/src/lib/reading/own-key/openrouter.ts
index aea5972..cf4b7b8 100644
--- a/apps/web/src/lib/reading/own-key/openrouter.ts
+++ b/apps/web/src/lib/reading/own-key/openrouter.ts
@@ -14,9 +14,11 @@ export const SIGN_IN_LIMIT_USD = 5;
 export const SIGN_IN_KEY_LABEL = 'yuhd.com readings';
 
 /** `storage` is this tab's sessionStorage by default; null is a tab that keeps nothing, as a blocked browser's is. */
-export type SignInOptions = { storage?: Storage | null; fetch?: Fetcher };
-export type FinishedSignIn = { ok: true; key: string; profileId: string } | { ok: false; problem: string };
-type Pending = { verifier: string; profileId: string };
+export type SignInOptions = { storage?: Storage | null; fetch?: Fetcher; remember?: boolean };
+export type FinishedSignIn =
+  { ok: true; key: string; profileId: string; remember: boolean } | { ok: false; problem: string };
+/** What the trip carries: the verifier, the profile it started from, and whether the key is to be remembered. */
+type Pending = { verifier: string; profileId: string; remember: boolean };
 
 const base64url = (bytes: Uint8Array): string =>
   btoa(String.fromCharCode(...bytes))
@@ -56,10 +58,10 @@ function keepPending(storage: Storage | null, pending: Pending): void {
 export async function startSignIn(
   profileId: string,
   callbackUrl: string,
-  { storage = storageOr(() => globalThis.sessionStorage) ?? null }: SignInOptions = {},
+  { storage = storageOr(() => globalThis.sessionStorage) ?? null, remember = false }: SignInOptions = {},
 ): Promise<string> {
   const verifier = verifierFrom();
-  const pending: Pending = { verifier, profileId };
+  const pending: Pending = { verifier, profileId, remember };
   keepPending(storage, pending);
   const address = new URL(OPENROUTER_AUTH);
   address.searchParams.set('callback_url', callbackUrl);
@@ -81,8 +83,9 @@ function takePending(storage: Storage | null): Pending | null {
     storage?.removeItem(SIGN_IN_ITEM);
     const parsed: unknown = JSON.parse(raw ?? 'null');
     if (typeof parsed !== 'object' || parsed === null) return null;
-    const { verifier, profileId } = parsed as Record<string, unknown>;
-    return typeof verifier === 'string' && typeof profileId === 'string' ? { verifier, profileId } : null;
+    const { verifier, profileId, remember } = parsed as Record<string, unknown>;
+    if (typeof verifier !== 'string' || typeof profileId !== 'string') return null;
+    return { verifier, profileId, remember: remember === true };
   } catch {
     // A damaged entry is a sign-in this tab can't finish: the visitor connects again.
     return null;
@@ -116,6 +119,6 @@ export async function finishSignIn(
   const body: unknown = response.ok ? await response.json().catch(() => null) : null;
   const key = typeof body === 'object' && body !== null ? (body as Record<string, unknown>)['key'] : undefined;
   return typeof key === 'string' && key !== ''
-    ? { ok: true, key, profileId: pending.profileId }
+    ? { ok: true, key, profileId: pending.profileId, remember: pending.remember }
     : { ok: false, problem: 'OpenRouter didn’t finish the sign-in. Connect OpenRouter again.' };
 }
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/openrouter.test.ts && pnpm exec vitest run --project browser src/components/reading/ReadingPage.own-key.browser.test.ts`
Expected: PASS, then PASS on Chromium and WebKit (12 tests in the node run, then 22 in the browser run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/own-key/openrouter.test.ts apps/web/src/lib/reading/own-key/openrouter.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/own-key/openrouter.test.ts apps/web/src/lib/reading/own-key/openrouter.ts
git commit -m "feat(web): Connect OpenRouter goes to its sign-in and comes back with the key" -m "Spec 7: the visitor signs in at OpenRouter with no key to copy and comes back to the reading page with a code, which is traded for a key held or remembered as they asked before leaving; the address is set back to the profile the sign-in left from, with no code in it, and the own-key section leads on OpenRouter's models. A code this tab never asked for is said so, and nothing is sent." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 8: The own-key path end to end

Spec §8.2: "stand-in providers for both adapters (a good stream, an error, a stop)", on the built site under its real headers. Playwright's `page.route` answers each provider's CORS preflight and request: a reading written with an Anthropic key (under `cspTest`, no violation), one with a pasted OpenRouter key through the chat-completions adapter, a refused key said in plain words, a reading stopped before the provider answered, OpenRouter's sign-in there and back (its sign-in a 302 to the callback with a code), and axe over the open section. WebKit is skipped in this file: Playwright's WebKit sends a request that needs a CORS preflight past `page.route` to the real provider (found building it: an unskipped run asked the real models lists, with a made-up key), and the component tests run the whole path in WebKit with `fetch` injected. These tests pass the first time they run, since Tasks 1 to 7 built what they check.

**Files:**
- Test: `apps/web/e2e/own-key.spec.ts`

**Interfaces:**
- Consumes: Tasks 1 to 7; `cspTest`, `seedProfile`, `SEED_ID` (`e2e/helpers.ts`).
- Produces: `e2e/own-key.spec.ts`.

- [ ] **Step 1: Write the tests**

`apps/web/e2e/own-key.spec.ts`:

```ts
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type Route, test } from '@playwright/test';
import { cspTest, SEED_ID, seedProfile } from './helpers';

const ENGINE = { timeout: 60_000 };

/**
 * Playwright's WebKit sends a cross-origin request that needs a CORS preflight past `page.route`, to the real provider,
 * so these stand-ins can't answer it there; the component tests (ReadingPage.own-key.browser.test.ts) run the whole
 * path in WebKit, with fetch injected.
 */
test.beforeEach(({ browserName }) => {
  test.skip(browserName === 'webkit', "Playwright's WebKit routes no request that needs a CORS preflight");
});
const READING = '# The Deer\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧. ';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers':
    'authorization, content-type, x-api-key, anthropic-version, anthropic-dangerous-direct-browser-access',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
};

const event = (name: string, data: unknown): string => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const ANTHROPIC_STREAM = [
  event('message_start', { type: 'message_start', message: { id: 'msg_e2e' } }),
  event('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: READING } }),
  event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } }),
  event('message_stop', { type: 'message_stop' }),
].join('');
const OPENAI_STREAM = [
  `data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: READING }, finish_reason: null }] })}\n\n`,
  `data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] })}\n\n`,
  'data: [DONE]\n\n',
].join('');

/** Answers a browser's CORS preflight as the providers do, or hands the request to `answer`. */
function provider(answer: (route: Route) => Promise<void>): (route: Route) => Promise<void> {
  return async (route) => {
    if (route.request().method() === 'OPTIONS') await route.fulfill({ status: 204, headers: CORS });
    else await answer(route);
  };
}

const sse = (body: string) => ({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body });

/** A stand-in Anthropic: its models, and a reply as `reply` answers it. */
async function standInAnthropic(page: Page, reply: (route: Route) => Promise<void>): Promise<void> {
  await page.route(
    'https://api.anthropic.com/v1/models**',
    provider((route) =>
      route.fulfill({
        status: 200,
        headers: CORS,
        json: { data: [{ type: 'model', id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5', max_tokens: 128000 }] },
      }),
    ),
  );
  await page.route('https://api.anthropic.com/v1/messages', provider(reply));
}

async function openTheMenu(page: Page): Promise<void> {
  await seedProfile(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled(ENGINE);
}

async function pasteAnthropicKey(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Anthropic', exact: true }).click();
  await page.getByLabel('Your Anthropic key').fill('sk-ant-api03-e2e');
  await expect(page.getByRole('button', { name: /^Model: Claude Opus 5\.5/ })).toBeVisible();
}

cspTest(
  "writes a reading with an Anthropic key, streamed from the browser under the site's policy",
  async ({ page, cspViolations }) => {
    // #given the menu, and a stand-in Anthropic that streams a short reading
    await standInAnthropic(page, (route) => route.fulfill(sse(ANTHROPIC_STREAM)));
    await openTheMenu(page);
    await pasteAnthropicKey(page);
    // #when the visitor writes it
    await page.getByRole('button', { name: 'Write my reading' }).click();
    // #then it is kept and opened, with nothing the policy blocked
    await expect(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
    await expect(page.getByText(/written by|kept/i).first()).toBeVisible();
    expect(cspViolations).toEqual([]);
  },
);

test('writes a reading with a pasted OpenRouter key, through the chat-completions adapter', async ({ page }) => {
  await page.route(
    'https://openrouter.ai/api/v1/models',
    provider((route) =>
      route.fulfill({
        status: 200,
        headers: CORS,
        json: { data: [{ id: 'anthropic/claude-opus-5.5', name: 'Anthropic: Claude Opus 5.5' }] },
      }),
    ),
  );
  await page.route(
    'https://openrouter.ai/api/v1/chat/completions',
    provider((route) => route.fulfill(sse(OPENAI_STREAM))),
  );
  await openTheMenu(page);
  await page.getByRole('button', { name: 'OpenRouter', exact: true }).click();
  await page.getByLabel('Or paste an OpenRouter key').fill('sk-or-v1-e2e');
  await expect(page.getByRole('button', { name: /^Model: Anthropic: Claude Opus 5\.5/ })).toBeVisible();
  await page.getByRole('button', { name: 'Write my reading' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
});

test('says a refused key in plain words, back on the menu, and keeps nothing', async ({ page }) => {
  await standInAnthropic(page, (route) =>
    route.fulfill({
      status: 401,
      headers: CORS,
      json: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
    }),
  );
  await openTheMenu(page);
  await pasteAnthropicKey(page);
  await page.getByRole('button', { name: 'Write my reading' }).click();
  await expect(page.getByText(/^Anthropic didn’t accept this key\./)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'A new reading' })).toBeVisible();
});

test('stops a reading the provider has not begun, back on the menu with nothing to say', async ({ page }) => {
  // #given a provider that has not answered yet
  let release: () => void = () => {};
  const answered = new Promise<void>((resolve) => {
    release = resolve;
  });
  await standInAnthropic(page, async (route) => {
    await answered;
    await route.abort().catch(() => undefined);
  });
  await openTheMenu(page);
  await pasteAnthropicKey(page);
  await page.getByRole('button', { name: 'Write my reading' }).click();
  // #when the visitor stops it
  await page.getByRole('button', { name: 'Stop' }).click();
  // #then the menu is back, with no problem said
  await expect(page.getByRole('heading', { level: 1, name: 'A new reading' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  release();
});

test("connects OpenRouter: off to its sign-in and back with a key, the section leading with OpenRouter's models", async ({
  page,
}) => {
  // #given a stand-in OpenRouter: its sign-in sends the visitor straight back with a code
  await page.route('https://openrouter.ai/auth**', async (route) => {
    const back = new URL(new URL(route.request().url()).searchParams.get('callback_url') ?? '');
    back.searchParams.set('code', 'e2e-code');
    await route.fulfill({ status: 302, headers: { location: back.toString() } });
  });
  await page.route(
    'https://openrouter.ai/api/v1/auth/keys',
    provider((route) =>
      route.fulfill({ status: 200, headers: CORS, json: { key: 'sk-or-v1-e2e', user_id: 'user_e2e' } }),
    ),
  );
  await page.route(
    'https://openrouter.ai/api/v1/models',
    provider((route) =>
      route.fulfill({
        status: 200,
        headers: CORS,
        json: { data: [{ id: 'anthropic/claude-opus-5.5', name: 'Anthropic: Claude Opus 5.5' }] },
      }),
    ),
  );
  await openTheMenu(page);
  // #when the visitor connects OpenRouter
  await page.getByRole('button', { name: 'OpenRouter', exact: true }).click();
  await page.getByRole('button', { name: 'Connect OpenRouter' }).click();
  // #then they are back on this profile's reading page, no code in the address, the section leading with the key
  await expect(page.getByText('OpenRouter · Anthropic: Claude Opus 5.5')).toBeVisible(ENGINE);
  expect(new URL(page.url()).search).toBe('');
  expect(new URL(page.url()).hash).toBe(`#${SEED_ID}`);
});

test('the own-key section, opened with a key and its models, passes axe', async ({ page }) => {
  await standInAnthropic(page, (route) => route.fulfill(sse(ANTHROPIC_STREAM)));
  await openTheMenu(page);
  await pasteAnthropicKey(page);
  await page.getByRole('button', { name: /^Model: / }).click();
  await page.getByRole('checkbox', { name: 'Remember on this device' }).click();
  const results = await new AxeBuilder({ page }).include('.path').analyze();
  expect(results.violations).toEqual([]);
});
```

- [ ] **Step 2: Run them to see them pass**

Run: `cd apps/web && pnpm build && pnpm exec playwright test e2e/own-key.spec.ts`
Expected: 12 passed and 6 skipped (WebKit)

- [ ] **Step 3: Format, check and commit**

```bash
for f in apps/web/e2e/own-key.spec.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/e2e/own-key.spec.ts
git commit -m "test(web): the own-key path end to end, against stand-in providers" -m "Spec 8.2: on the built site under its real headers, a reading written with an Anthropic key and with a pasted OpenRouter key, a refused key said in plain words, a reading stopped before the provider answered, OpenRouter's sign-in there and back, and axe over the section; no CSP violation. WebKit is skipped there, since Playwright's WebKit routes no request that needs a CORS preflight; the component tests run the path in WebKit." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Finish plan 2b

- [ ] **Step 1: Run every gate on the branch**

```bash
pnpm lint
pnpm --filter @yuhd/web check
pnpm --filter @yuhd/web test
pnpm --filter @yuhd/engine test
pnpm --filter @yuhd/web build && cd apps/web && pnpm exec playwright test && cd ../..
grep -rn '{@html\|innerHTML\|outerHTML\|insertAdjacentHTML' apps/web/src --include='*.svelte' --include='*.ts' --exclude='*.test.ts'
grep -rn "from '@yuhd/engine'" apps/web/src/lib/reading apps/web/src/components/reading | grep -v 'import type'
grep -rn "setAttribute('style'" apps/web/src --include='*.svelte' --include='*.ts' --exclude='*.test.ts'
git diff 2bd4503 -- apps/web/package.json
```

Expected: lint and check clean; every test passes (web 2,080 and the speed test, engine 1,471 with 2 skipped, e2e 228 passed and 51 skipped by project); the three greps print nothing; `package.json` unchanged.

- [ ] **Step 2: Look at it**

From the built site (`wrangler dev --port 4420`), at 1,440 px and on a phone, in Chromium and WebKit: choose a provider, paste a made-up key and see the problem said; choose Ollama and see its start line; with the stand-in routes of `e2e/own-key.spec.ts` (or a real key the maintainer holds, with their OK), write a reading and watch the book fill, Stop one, keep one stopped early, and see the line under it. Compare with the comps (`docs/design/3b-own-key/`). Record in the ledger what the tests can't see, as a ruling or a fix.

- [ ] **Step 3: Hand off to plan 2c**

Record in the ledger every ruling made and every deferred minor. Plan 2b is done when its final review passes; it is not pushed alone (the header's ruling). Plan 2c is written next: follow-ups as the book's last page "Your questions" and in the keepsake (comps decision 11; spec §7: "Each sends the prompt, the reading and the thread so far. Replies are checked against the reading's saved ID set and kept in its thread"), with plan 2a's ruling that the thread keeps its turns alternating and never empty; Part 1's deferred minor 6; the maintainer's per-provider checklist (spec §8.2), carrying plan 2a's list (Chrome's Local Network Access and a first request from the visitor's gesture, Safari and the local servers, xAI's wildcard preflight, Gemini's key rules, LM Studio's CORS headers and context length, a provider's low default output cap, the Claude 5.6 models not in the evals); PRODUCT.md, the README and DESIGN.md; the design finish review and the motion review; and the Impeccable design sidecar refreshed with `document`. Then Part 2 ships.
