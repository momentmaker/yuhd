# yuhd phase 3b, part 2c: follow-ups, the checklist and the finish — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The last of Part 2. A kept reading answers follow-ups on its last page, "Your questions", and the keepsake prints them. Part 1's deferred minor 6 is settled, and the menu's choices survive OpenRouter's sign-in. The maintainer gets a checklist for one real reading with each preset, and the README, PRODUCT.md and overview describe the own-key path. The path then passes the design finish review and the motion review, and DESIGN.md records it as it shipped. Then Part 2 ships.

**Architecture:** Plan 2a's `conversation` already builds a follow-up's turns (the prompt, the reading, the thread so far, then the question). A new pure module beside it, `follow-ups.ts`, keeps a question and its answer as a pair, makes the thread a page for the keepsake, and picks the key and model to ask with. A new component, `FollowUps`, draws the page. `ReadingBook` takes one more page after "Then and now", and `ReadingPage` streams the answer in with plan 2a's `streamReply`, drawn once a frame as plan 2b's readings are, and saves it with Part 1's `save`. The component tests drive the page with stand-in providers streaming real `ReadableStream`s, as plan 2b's do; the e2e test runs the built site under its real headers.

**Tech Stack:** Astro 7.5.2, Svelte 5.61.1 (runes, snippets), TypeScript 6.0.3, Vitest 5.1.2 (node and browser projects, Chromium and WebKit), Playwright 1.66.0, `idb` 8.0.4, the Fetch and Streams APIs; the Impeccable agents (`impeccable-finish-reviewer`, `impeccable-motion-reviewer`, `impeccable-documenter`) for Task 10.

**Spec:** `docs/superpowers/specs/2026-12-21-yuhd-readings-3b-design.md` (binding). The sections are §7 (follow-ups), §6.1 (the record's follow-up thread), §8.2 (the maintainer's checklist) and §8, step 8 (the finish review). The approved comps are `docs/design/3b-own-key/` (README decisions 1 to 11, approved 2026-12-23 at `ab22136`). This plan builds decision 11 and reviews 1 to 11 as built.

**Builds on:** plan 2a, pushed at `2bd4503`. Plan 2b is merged on local `main` at `e94bee8` and not pushed: Part 2 ships whole, after this plan. Their ledgers hold their hand-offs: `.superpowers/sdd/2026-12-22-yuhd-readings-3b-part-2a/progress.md` and `.superpowers/sdd/2026-12-23-yuhd-readings-3b-part-2b/progress.md`.

**Rulings taken in this plan (2026-12-23):**
1. A follow-up is asked with the reading's own provider and model when its key is held (a server on this computer needs none). Otherwise it uses the visitor's current own-key choice, with a key held for it. With neither, the page says how to get a key. The spec says what a follow-up sends, not with which key.
2. An answer is kept only when written to its end. A stopped, refused or broken one isn't, and its question waits in the box, because plan 2a ruled that the thread's turns alternate and are never empty. A reading stopped early can be kept (comps decision 9), but an answer is short, and asking again costs one question.
3. The line under Ask names the model by its ID, as the reading's colophon does (plan 2b's ruling): a reading keeps only the ID, and naming it would cost a request to the provider's models list on each visit. Task 10's finish review rules on it.
4. The thread prints as the keepsake's last page, "Your questions", after the reading (comps decision 11). Each question is quoted in the visitor's own words, so a bracket they typed stays words.
5. Ask waits until the reading's prompt and IDs are ready, and says why. If this device couldn't rebuild the chart (the same test as the book's own notice), it says the reading can't be asked about here. One case can't be told apart: a pasted reading with no prompt, whose own chart alone fails to rebuild while today's chart works, says it waits. The page asks the engine again the next time the reading is opened.
6. Plan 2b ruled that this plan's checklist would export an own-key reading. Part 1's `yuhd-file.test.ts` already round-trips every field of an own-key reading with a thread ("keeps every field yuhd wrote, at every depth"), so the checklist doesn't repeat it.
7. Plan 2b's deferred minors: minor 6 (while a reading is written, the contents' links seem to do nothing) goes to Task 10's finish review. Minors 7 (the pages to come are counted, not matched) and 9 (the service worker caches the sign-in's spent return address) and the remaining nits stay deferred.
8. A follow-up's answer shows no tally; the comps draw none.
9. Lighthouse for the own-key states (plan 2b's ruling, carried here): Lighthouse measures a page's load, and the path changes it only through its bundle. Task 11 runs the site's Lighthouse budgets; the own-key e2e's axe checks cover the states.

**Checked before handoff:** every task's code was built in a scratch copy of `main` at `e94bee8`, one commit per task. Each commit was linted and type-checked, and its own tests were run (the counts are in each task's last run step). On the final tree:
- `pnpm lint` is clean, and `pnpm --filter @yuhd/web check` reports 0 errors and 0 warnings (874 files);
- `pnpm --filter @yuhd/web test` passes 2,188 tests and the speed test (plan 2b ended at 2,127); `pnpm --filter @yuhd/engine test` passes 1,471, with 2 skipped (the engine is untouched);
- `pnpm --filter @yuhd/web build`, then the full Playwright suite: 230 passed and 55 skipped by project;
- the three greps of Task 11 print nothing, and `package.json` is unchanged;
- Task 10's captures were run once: 28 files, each showing its state.

Found while building, and settled in the tasks that own them:
- On a reading whose chart this device couldn't rebuild, Ask stayed dimmed for good, with no word on the page. Ask now says why it waits (Tasks 2 and 4; Review Focus 5).
- The comps put a line under "Your questions": "Ask what the reading left open. Each answer is checked against the chart this reading was written for." (Task 2).
- Minor 6's notes test first passed for the wrong reason. Until today's year has been asked for, the page has no chart of today's to borrow names from, so the test now waits for that (Task 5).
- The contents date earlier readings by their prompt's day, not their creation (Task 4's test).
- `page.route` can't hold a reply open, so the capture spec's stand-in lives inside the page as an init script. No request leaves the browser (Task 10).

## Global Constraints

- "Follow-ups are unlimited. Each sends the prompt, the reading and the thread so far. Replies are checked against the reading's saved ID set and kept in its thread" (spec §7).
- "Before Part 2 ships, the maintainer makes one real reading with each preset from a checklist" (§8.2). Real provider calls cost real money: only the maintainer makes them, or someone else with the maintainer's OK at that moment. No real key goes in any test or capture.
- "Errors in plain words" (§7), the words of plan 2a's `problems.ts`.
- The One Ember Rule (DESIGN.md): one Ember per view, on its likeliest action. On "Your questions" it is Ask (comps decision 11).
- Never insert HTML: no `{@html}`, `innerHTML`, `outerHTML` or `insertAdjacentHTML` outside tests, and no `setAttribute('style'` (the site's policy blocks it).
- No class a component sets may be one that `global.css` styles, except `brand`, `visually-hidden` and `go` (the class guard).
- Fixtures use only made-up people or people who have died; no real key or account appears in any test.
- American English in code, comments, copy and commit messages; no linter warnings; Biome's formatting.
- Commit messages carry no backticks, double quotes or `$`, and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Ports: e2e on 4417 (its config), Lighthouse on 4419, ad-hoc previews on 4420; never 3000 or 4321.
- Never push from a task. Part 2 ships after the final review, with the maintainer's OK at that moment (the plan's last section).

## Review Focus

1. **A follow-up the provider refuses before a word** (a rejected key, no credit, a prompt grown too long with the thread): a person expects the problem in plain words under Ask, the question still in the box, and nothing added to the thread. Pinned in Task 4.
2. **A follow-up that breaks after its first words**: a person expects nothing of it kept, the problem said, and the question kept to ask again, with the thread's turns still in pairs. Pinned in Task 4.
3. **Another reading opened while an answer is written**: a person expects the answer called off and kept on neither reading. Pinned in Task 4.
4. **Another tab forgetting everything while an answer is written**: a person expects the answer called off, this tab gone home, and nothing kept. Pinned in Task 4.
5. **A reading whose chart this device can't rebuild** (an imported reading, an engine that can't start): a person expects to be told why they can't ask, not a dimmed Ask with no word. Pinned in Tasks 2 and 4.

## Files

```
apps/web/src/lib/reading/own-key/follow-ups.ts       a reading's follow-ups (Task 1)
apps/web/src/components/reading/FollowUps.svelte     Your questions (Task 2)
apps/web/src/components/reading/ReadingBook.svelte   one more page after Then and now (Task 3)
apps/web/src/components/reading/ReadingPage.svelte   asking follow-ups; minor 6; the sign-in's choices (Tasks 4, 5, 6)
apps/web/src/lib/chart/testing.ts                    a year that never answers (Task 5)
apps/web/src/lib/reading/own-key/openrouter.ts       the menu's request across the sign-in (Task 6)
apps/web/e2e/own-key.spec.ts                         a follow-up end to end (Task 7)
docs/superpowers/checklists/2026-12-23-readings-own-key.md   the maintainer's checklist (Task 8)
README.md, PRODUCT.md, docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md   (Task 9)
apps/web/e2e/capture.spec.ts                         the finish review's captures (Task 10)
DESIGN.md                                            the own-key path as it shipped (Task 10)
```

---


### Task 1: A reading's follow-ups, in plain TypeScript

"Follow-ups are unlimited. Each sends the prompt, the reading and the thread so far. Replies are checked against the reading's saved ID set and kept in its thread" (spec §7). `withAnswer` keeps a question and its answer as a pair at the end of the thread, so the turns sent back alternate, and refuses an empty one, which a provider would refuse to read back (plan 2a's ruling). `threadPage` makes the thread one more page for the keepsake: each question a quote of the visitor's own words (a bracket they typed stays words, never a citation), each answer through the Markdown reader with its tags checked. `followUpWith` picks what a follow-up is asked with: the reading's own provider and model when its key is held (a server on this computer needs none), else the visitor's current choice with a held key, else nothing, and the page says how to get a key. The model is named by its ID, as the reading keeps it; listing the provider's models only to name it would cost a request a visit.

**Files:**
- Create: `apps/web/src/lib/reading/own-key/follow-ups.ts`
- Test: `apps/web/src/lib/reading/own-key/follow-ups.test.ts`

**Interfaces:**
- Consumes: `ReadingRecord`, `ThreadTurn` (`record.ts`); `BookPage` (`book.ts`); `parseReading` (`markdown.ts`); `Model` (`adapter.ts`); `OwnKeyChoice` (`choice.ts`); `KeyRing` (`keys.ts`); `Preset`, `presetById` (`presets.ts`).
- Produces: `FollowUpWith` (`preset`, `model`, `key`), `withAnswer(record, question, answer, asked, answered)`, `threadPage(thread, ids): BookPage | null`, `followUpWith(record, choice, ring): FollowUpWith | null` in `lib/reading/own-key/follow-ups.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/own-key/follow-ups.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { readingOf } from '../testing.ts';
import { followUpWith, threadPage, withAnswer } from './follow-ups.ts';
import { KeyRing } from './keys.ts';

const asked = new Date('2026-12-23T10:00:00.000Z');
const answered = new Date('2026-12-23T10:00:20.000Z');
const ownKey = readingOf({
  profileId: 'p1',
  source: { path: 'own-key', provider: 'anthropic', model: 'claude-opus-5-5' },
});
const copied = readingOf({ profileId: 'p1', source: { path: 'copy' } });

describe('withAnswer', () => {
  it("adds a question and its answer to the end of the reading's thread, so its turns alternate (spec §7)", () => {
    const once = withAnswer(ownKey, 'What about Saturn?', 'Saturn ⟦jy:saturn:sign:aquarius⟧.', asked, answered);
    const twice = withAnswer(once, 'And now?', 'Begin.', asked, answered);
    expect(twice.thread).toEqual([
      { role: 'visitor', text: 'What about Saturn?', at: '2026-12-23T10:00:00.000Z' },
      { role: 'reader', text: 'Saturn ⟦jy:saturn:sign:aquarius⟧.', at: '2026-12-23T10:00:20.000Z' },
      { role: 'visitor', text: 'And now?', at: '2026-12-23T10:00:00.000Z' },
      { role: 'reader', text: 'Begin.', at: '2026-12-23T10:00:20.000Z' },
    ]);
  });

  it('refuses a turn with nothing in it, which a provider would refuse to read back', () => {
    expect(() => withAnswer(ownKey, ' ', 'An answer.', asked, answered)).toThrow(/question and its answer/);
    expect(() => withAnswer(ownKey, 'A question?', '', asked, answered)).toThrow(/question and its answer/);
  });
});

describe('threadPage', () => {
  it('is no page for a reading with no questions', () => {
    expect(threadPage([], new Set())).toBeNull();
  });

  it('is one more page, Your questions: each question as a quote, then its answer with its tags checked', () => {
    const thread = withAnswer(
      ownKey,
      'What about Saturn?',
      'Saturn turns ⟦jy:saturn:sign:aquarius⟧.',
      asked,
      answered,
    ).thread;
    const page = threadPage(thread, new Set(['jy:saturn:sign:aquarius']));
    expect([page?.title, page?.blocks.map((b) => b.kind)]).toEqual(['Your questions', ['quote', 'paragraph']]);
    const answer = page?.blocks[1];
    const citation = answer?.kind === 'paragraph' ? answer.children.find((c) => c.kind === 'citation') : undefined;
    expect(citation?.kind === 'citation' && citation.status).toBe('found');
  });

  it("keeps a visitor's own brackets in a question as words, never as a citation", () => {
    const thread = withAnswer(ownKey, 'What is ⟦hd:type:manifestor⟧?', 'You begin.', asked, answered).thread;
    const question = threadPage(thread, new Set(['hd:type:manifestor']))?.blocks[0];
    expect(question).toEqual({ kind: 'quote', children: [{ kind: 'text', text: 'What is ⟦hd:type:manifestor⟧?' }] });
  });
});

describe('followUpWith', () => {
  const ring = (...held: [string, string][]): KeyRing => {
    const keys = new KeyRing(undefined);
    for (const [preset, key] of held) keys.hold(preset, key);
    return keys;
  };

  it("asks with the reading's own provider and model when its key is held", () => {
    const asking = followUpWith(
      ownKey,
      { preset: 'openai', model: 'gpt-6.2-sol' },
      ring(['anthropic', 'sk-ant'], ['openai', 'sk-oa']),
    );
    expect([asking?.preset.id, asking?.model.id, asking?.key]).toEqual(['anthropic', 'claude-opus-5-5', 'sk-ant']);
  });

  it('asks with the visitor’s own choice for a reading from a chat, or when the reading’s key is gone', () => {
    const choice = { preset: 'openai', model: 'gpt-6.2-sol' };
    expect([
      followUpWith(copied, choice, ring(['openai', 'sk-oa']))?.preset.id,
      followUpWith(ownKey, choice, ring(['openai', 'sk-oa']))?.preset.id,
    ]).toEqual(['openai', 'openai']);
  });

  it('is nothing to ask with when no key is held for either', () => {
    expect(followUpWith(ownKey, { preset: 'openai', model: 'gpt-6.2-sol' }, ring())).toBeNull();
  });

  it('asks a server on this computer with no key', () => {
    const local = readingOf({
      profileId: 'p1',
      source: { path: 'own-key', provider: 'ollama', model: 'llama3.3:70b' },
    });
    expect(followUpWith(local, null, ring())).toMatchObject({ key: '', model: { id: 'llama3.3:70b' } });
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/follow-ups.test.ts`
Expected: FAIL: "Cannot find module './follow-ups.ts'".

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/own-key/follow-ups.ts`:

```ts
import type { BookPage } from '../book.ts';
import { parseReading } from '../markdown.ts';
import type { ReadingRecord, ThreadTurn } from '../record.ts';
import type { Model } from './adapter.ts';
import type { OwnKeyChoice } from './choice.ts';
import type { KeyRing } from './keys.ts';
import { type Preset, presetById } from './presets.ts';

/** What a follow-up is asked with: the provider, its model, and the key (empty for a server on this computer). */
export type FollowUpWith = { preset: Preset; model: Model; key: string };

/**
 * The reading with one more question and its answer at the end of its thread (spec §7: "kept in its thread"): a pair,
 * so the turns sent back alternate, and never an empty turn, which a provider refuses to read back.
 */
export function withAnswer(
  record: ReadingRecord,
  question: string,
  answer: string,
  asked: Date,
  answered: Date,
): ReadingRecord {
  if (question.trim() === '' || answer.trim() === '')
    throw new Error('a follow-up keeps both its question and its answer');
  const turns: ThreadTurn[] = [
    { role: 'visitor', text: question, at: asked.toISOString() },
    { role: 'reader', text: answer, at: answered.toISOString() },
  ];
  return { ...record, thread: [...record.thread, ...turns] };
}

/**
 * A reading's thread as one more page of its book, for the keepsake (own-key comps decision 11): each question as a
 * quote, its words as the visitor wrote them, then its answer with its tags checked against the reading's IDs.
 */
export function threadPage(thread: readonly ThreadTurn[], ids: ReadonlySet<string>): BookPage | null {
  if (thread.length === 0) return null;
  const blocks = thread.flatMap((turn) =>
    turn.role === 'visitor'
      ? [{ kind: 'quote' as const, children: [{ kind: 'text' as const, text: turn.text }] }]
      : parseReading(turn.text, ids),
  );
  return { title: 'Your questions', blocks };
}

/**
 * What a follow-up is asked with (spec §7): the reading's own provider and model when its key is held, or a server on
 * this computer; else the visitor's current choice when its key is held; else nothing, and the page says how to get a
 * key. The model is named by its ID, as the reading keeps it.
 */
export function followUpWith(record: ReadingRecord, choice: OwnKeyChoice | null, ring: KeyRing): FollowUpWith | null {
  const own = record.source.path === 'own-key' ? { preset: record.source.provider, model: record.source.model } : null;
  for (const option of [own, choice]) {
    const preset = option ? presetById(option.preset) : undefined;
    if (!option || !preset || option.model === '') continue;
    const key = preset.local ? '' : ring.key(preset.id);
    if (key !== undefined) return { preset, model: { id: option.model, name: option.model }, key };
  }
  return null;
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/follow-ups.test.ts`
Expected: PASS. (9 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/lib/reading/own-key/follow-ups.test.ts apps/web/src/lib/reading/own-key/follow-ups.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/own-key/follow-ups.test.ts apps/web/src/lib/reading/own-key/follow-ups.ts
git commit -m "feat(web): a reading's follow-ups: kept as pairs, printed as a page, asked with a held key" -m "Spec 7: a question and its answer are kept at the end of the reading's thread as a pair, never an empty turn; the thread prints as one more page, Your questions, each question a quote of the visitor's own words and each answer checked against the reading's IDs; a follow-up is asked with the reading's own provider and model when its key is held, else the visitor's choice with a held key." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 2: Your questions

Own-key comps decision 11: "'Ask what the reading left open. Each answer is checked against the chart this reading was written for.' Each question in italic under 'You asked, <date>', each answer as reading prose with its marks; then 'Ask about this reading', a box, Ask (the Ember on this page), and the line 'Asked with your Anthropic key, Claude Opus 5.5, with the prompt, the reading and these questions so far.'" `FollowUps` draws the line under the page's heading, the thread and the box. An answer being written shows its question and ends at the writing point, with Stop, Ask waiting; a problem is said under Ask in plan 2a's words, the question kept in the box; the box clears once the answer is kept (the thread grows). With no key held the page says how to get one, with no Ask to press; while the chart a reading was written for is still being rebuilt, or when it couldn't be, Ask waits and the page says why under it (`waiting`, worded by the page), never a dimmed button with no word. The question is at most 500 characters, as the menu's own is. The question's words sit in their own span, so they read as themselves; class names are chosen clear of `global.css`'s.

**Files:**
- Create: `apps/web/src/components/reading/FollowUps.svelte`
- Test: `apps/web/src/components/reading/FollowUps.browser.test.ts`

**Interfaces:**
- Consumes: Task 1's `FollowUpWith`; `Prose` (Part 1, with plan 2b's `writing`); `shownText` (plan 2b's `writing.ts`); `problemWords` (plan 2a); `QUESTION_MAX` (`menu.ts`).
- Produces: `FollowUps.svelte` (`thread`, `ids`, `facts`, `place`, `href`, `asking`, `answer`, `waiting: string | null`, `onask(question)`, `onstop()`, `timeZone`) and its `Answering` (`question`, `text`, `live`, `problem`).

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/FollowUps.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { presetById } from '../../lib/reading/own-key/presets';
import type { ThreadTurn } from '../../lib/reading/record';
import FollowUps from './FollowUps.svelte';

const anthropic = presetById('anthropic');
if (!anthropic) throw new Error('the presets lost Anthropic');
const WITH = { preset: anthropic, model: { id: 'claude-opus-5-5', name: 'claude-opus-5-5' }, key: 'sk-ant' };
const THREAD: ThreadTurn[] = [
  { role: 'visitor', text: 'What about Saturn?', at: '2026-12-23T10:00:00.000Z' },
  { role: 'reader', text: 'You begin things ⟦hd:type:manifestor⟧.', at: '2026-12-23T10:00:20.000Z' },
];

type Over = Partial<{ thread: ThreadTurn[]; asking: typeof WITH | null; answer: unknown; waiting: string | null }>;
async function questions(over: Over = {}) {
  const onask = vi.fn();
  const onstop = vi.fn();
  const view = await render(FollowUps, {
    thread: over.thread ?? THREAD,
    ids: new Set(['hd:type:manifestor']),
    facts: new Map(),
    place: () => 'link' as const,
    href: (id: string) => id,
    asking: over.asking === undefined ? WITH : over.asking,
    answer: (over.answer ?? null) as never,
    waiting: over.waiting ?? null,
    onask,
    onstop,
    timeZone: 'UTC',
  });
  return { view, onask, onstop };
}

const WAITS = 'Ask waits while this device rebuilds the chart this reading was written for.';

const box = () => page.getByRole('textbox', { name: 'Ask about this reading' });
const ask = () => page.getByRole('button', { name: 'Ask', exact: true });

describe('Your questions', () => {
  it('says what the page is for, under its heading (comps decision 11)', async () => {
    await questions({ thread: [] });
    await expect
      .element(
        page.getByText(
          'Ask what the reading left open. Each answer is checked against the chart this reading was written for.',
        ),
      )
      .toBeVisible();
  });

  it('shows each question under the day it was asked, and its answer with its marks', async () => {
    await questions();
    await expect.element(page.getByText('You asked, December 23')).toBeVisible();
    await expect.element(page.getByText('What about Saturn?')).toBeVisible();
    expect(document.querySelectorAll('.prose .pt')).toHaveLength(1);
  });

  it('asks the question as typed, without the spaces around it, and only once there is one', async () => {
    const { onask } = await questions();
    await expect.element(ask()).toBeDisabled();
    await box().fill('  And should I begin now?  ');
    await ask().click();
    expect(onask).toHaveBeenCalledWith('And should I begin now?');
  });

  it('says what it asks with, the prompt, the reading and the questions so far (comps decision 11)', async () => {
    await questions();
    await expect
      .element(
        page.getByText(
          'Asked with your Anthropic key, claude-opus-5-5, with the prompt, the reading and these questions so far.',
        ),
      )
      .toBeVisible();
  });

  it('writes an answer as it arrives, ending at the writing point, with Stop, and Ask waiting', async () => {
    const { onstop } = await questions({
      answer: { question: 'And now?', text: 'Begin, ', live: true, problem: null },
    });
    await expect.element(page.getByText('And now?')).toBeVisible();
    expect(document.querySelectorAll('.prose .point')).toHaveLength(1);
    await page.getByRole('button', { name: 'Stop' }).click();
    expect(onstop).toHaveBeenCalledOnce();
    await expect.element(ask()).toBeDisabled();
  });

  it('says what went wrong under Ask, keeping the question in the box to ask again', async () => {
    const { view } = await questions();
    await box().fill('And now?');
    await view.rerender({
      answer: { question: 'And now?', text: '', live: false, problem: { kind: 'limit', said: null } },
    });
    await expect.element(page.getByText(/^Anthropic says this key is out of credit/)).toBeVisible();
    await expect.element(box()).toHaveValue('And now?');
  });

  it('clears the box once the answer is kept in the thread', async () => {
    const { view } = await questions();
    await box().fill('And now?');
    await view.rerender({
      thread: [
        ...THREAD,
        { role: 'visitor', text: 'And now?', at: '2026-12-23T10:01:00.000Z' },
        { role: 'reader', text: 'Begin.', at: '2026-12-23T10:01:09.000Z' },
      ],
    });
    await expect.element(box()).toHaveValue('');
  });

  it('says how to ask when no key is held, with no Ask to press', async () => {
    await questions({ asking: null });
    await expect.element(page.getByText(/To ask, write with your own key/)).toBeVisible();
    expect(ask().elements()).toHaveLength(0);
  });

  it('waits while the chart this reading was written for is still being rebuilt', async () => {
    await questions({ waiting: WAITS });
    await box().fill('And now?');
    await expect.element(ask()).toBeDisabled();
  });

  it('says why Ask waits, under it', async () => {
    await questions({ waiting: WAITS });
    await expect.element(page.getByText(WAITS)).toBeVisible();
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/FollowUps.browser.test.ts`
Expected: FAIL: the component's file can't be imported.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/FollowUps.svelte`:

```svelte
<script lang="ts">
import { untrack } from 'svelte';
import { parseReading } from '../../lib/reading/markdown';
import { QUESTION_MAX } from '../../lib/reading/menu';
import type { Place, PromptFact } from '../../lib/reading/notes';
import type { FollowUpWith } from '../../lib/reading/own-key/follow-ups';
import { type Problem, problemWords } from '../../lib/reading/own-key/problems';
import { shownText } from '../../lib/reading/own-key/writing';
import type { ThreadTurn } from '../../lib/reading/record';
import Prose from './Prose.svelte';

/**
 * "Your questions", the reading's last page (spec §7, own-key comps decision 11): each question under the day it was
 * asked, each answer with its marks checked against the reading's IDs, and a box to ask the next, the page's one
 * Ember. An answer being written ends at the writing point, with Stop.
 */
export type Answering = { question: string; text: string; live: boolean; problem: Problem | null };
type Props = {
  thread: readonly ThreadTurn[];
  ids: ReadonlySet<string>;
  facts: ReadonlyMap<string, readonly PromptFact[]>;
  place: (id: string) => Place;
  href: (id: string) => string;
  /** What the next question is asked with; null when no key is held, and the page says how to get one. */
  asking: FollowUpWith | null;
  /** The answer being written, or the last one's problem. */
  answer: Answering | null;
  /** Why Ask waits: the chart this reading was written for is still being rebuilt, or couldn't be. Null once it can ask. */
  waiting: string | null;
  onask: (question: string) => void;
  onstop: () => void;
  timeZone: string;
};
let { thread, ids, facts, place, href, asking, answer, waiting, onask, onstop, timeZone }: Props = $props();
const uid = $props.id();

let question = $state('');
let kept = untrack(() => thread.length);

// The box clears once its question's answer is kept in the thread; a question that failed stays to be asked again.
$effect(() => {
  if (thread.length > kept) question = '';
  kept = thread.length;
});

const pairs = $derived(
  thread.flatMap((turn, i) =>
    turn.role === 'visitor'
      ? [{ question: turn, answer: thread[i + 1]?.role === 'reader' ? thread[i + 1] : undefined }]
      : [],
  ),
);
const writing = $derived(answer?.live === true);
const canAsk = $derived(waiting === null && !writing && question.trim() !== '' && asking !== null);

const day = (at: string): string =>
  new Date(at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone });

function askedWith(chosen: FollowUpWith): string {
  const by = chosen.preset.local ? `${chosen.preset.name} on this computer` : `your ${chosen.preset.name} key`;
  return `Asked with ${by}, ${chosen.model.name}, with the prompt, the reading and these questions so far.`;
}

function submit(event: SubmitEvent): void {
  event.preventDefault();
  if (canAsk) onask(question.trim());
}
</script>

<p class="questions-sub">
  Ask what the reading left open. Each answer is checked against the chart this reading was written for.
</p>

{#each pairs as pair, i (i)}
  <p class="turn-asked"><span class="turn-day">You asked, {day(pair.question.at)}</span><span>{pair.question.text}</span></p>
  {#if pair.answer}
    <Prose blocks={parseReading(pair.answer.text, ids)} {facts} {place} {href} />
  {/if}
{/each}

{#if answer && (answer.live || answer.text !== '')}
  <p class="turn-asked">{answer.question}</p>
  <Prose blocks={parseReading(shownText(answer.text), ids)} {facts} {place} {href} writing={answer.live} />
  {#if answer.live}
    <button type="button" class="follow-stop" onclick={onstop}><i aria-hidden="true"></i>Stop</button>
  {/if}
{/if}

<form class="ask-box" aria-labelledby="{uid}-ask" onsubmit={submit}>
  <label class="ask-field" id="{uid}-ask" for="{uid}-question">Ask about this reading</label>
  <textarea
    id="{uid}-question"
    maxlength={QUESTION_MAX}
    placeholder="One question, in your own words"
    aria-describedby={asking && waiting ? `${uid}-waits ${uid}-with` : `${uid}-with`}
    bind:value={question}
  ></textarea>
  {#if asking}
    <button type="submit" class="go" disabled={!canAsk}>
      Ask
      <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true">
        <path d="M1 7h16M12 2l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8"></path>
      </svg>
    </button>
    {#if answer?.problem && !answer.live}
      <p class="follow-problem" role="alert">{problemWords(answer.problem, asking.preset, asking.model.id)}</p>
    {/if}
    {#if waiting}
      <p class="ask-waits" id="{uid}-waits">{waiting}</p>
    {/if}
    <p class="asked-with" id="{uid}-with">{askedWith(asking)}</p>
  {:else}
    <p class="asked-with" id="{uid}-with">
      To ask, write with your own key: choose a provider under A new reading, and come back to this page.
    </p>
  {/if}
</form>

<style>
  .questions-sub {
    max-width: 56ch;
    margin: 0 0 40px;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-2);
  }

  .turn-asked {
    max-width: 58ch;
    margin: 34px 0 14px;
    font-size: 19px;
    font-style: italic;
    color: var(--ink-2);
  }

  .turn-day {
    display: block;
    margin-bottom: 4px;
    font: 600 13px/1.3 var(--face-caps);
    font-style: normal;
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .follow-stop {
    display: inline-flex;
    gap: 10px;
    align-items: center;
    padding: 8px 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 18px;
    color: var(--ink);
    cursor: pointer;
  }

  .follow-stop i {
    width: 10px;
    height: 10px;
    border: 1px solid currentcolor;
    border-radius: 2px;
  }

  .ask-box {
    margin-top: 40px;
    padding-top: 22px;
    border-top: 1px solid rgb(241 234 217 / 0.1);
  }

  .ask-field {
    display: block;
    margin: 0 0 12px;
    font: 600 15px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  textarea {
    display: block;
    width: 100%;
    max-width: 62ch;
    min-height: 84px;
    margin: 0 0 18px;
    padding: 6px 0;
    border: 0;
    border-bottom: 1px solid var(--ink-3);
    background: transparent;
    font: inherit;
    font-size: 18px;
    color: var(--ink);
    resize: vertical;
  }

  textarea:focus {
    border-color: var(--arc);
    outline: none;
  }

  textarea::placeholder {
    font-style: italic;
    color: var(--ink-3);
  }

  .follow-problem {
    max-width: 58ch;
    margin: 16px 0 0;
    font-size: 17px;
    line-height: 1.5;
    color: var(--error);
  }

  .ask-waits {
    max-width: 58ch;
    margin: 16px 0 0;
    font-size: 17px;
    line-height: 1.5;
    color: var(--ink-2);
  }

  .asked-with {
    max-width: 58ch;
    margin: 12px 0 0;
    font-size: 15px;
    font-style: italic;
    color: var(--ink-3);
  }
</style>
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/FollowUps.browser.test.ts`
Expected: PASS on Chromium and WebKit. (20 tests in this run: 10 on each browser)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/FollowUps.browser.test.ts apps/web/src/components/reading/FollowUps.svelte; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/FollowUps.browser.test.ts apps/web/src/components/reading/FollowUps.svelte
git commit -m "feat(web): Your questions, the page a reading's follow-ups live on" -m "Own-key comps decision 11: what the page is for, each question under the day it was asked and each answer with its marks, a box to ask the next with Ask as the page's Ember, and the line saying what it asks with. An answer being written ends at the writing point, with Stop; a problem is said under Ask, the question kept in the box; with no key held the page says how to get one, and while Ask waits the page says why." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 3: The book turns on past Then and now

Comps decision 11 puts the questions on the book's last page, after "Then and now". `ReadingBook` takes `after`, one more page with its title and its content, counted in the folio ("4 of 4") and turned to as every page is.

**Files:**
- Modify: `apps/web/src/components/reading/ReadingBook.svelte`
- Test: `apps/web/src/components/reading/ReadingBook.browser.test.ts`

**Interfaces:**
- Consumes: Nothing new.
- Produces: `ReadingBook` prop `after?: { title: string; render: Snippet }`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/ReadingBook.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingBook.browser.test.ts b/apps/web/src/components/reading/ReadingBook.browser.test.ts
index cb62d5b..54957ff 100644
--- a/apps/web/src/components/reading/ReadingBook.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingBook.browser.test.ts
@@ -198,4 +198,25 @@ describe('a kept reading, as a book', () => {
     await open('Kept on this device.');
     await expect.element(page.getByText('Kept on this device.')).toBeVisible();
   });
+
+  it("turns on past Then and now to one more page when the book has one, as the reading's questions are", async () => {
+    // #given the book with a page after its back matter
+    const after = createRawSnippet(() => ({ render: () => '<p>The questions page.</p>' }));
+    await render(ReadingBook, {
+      title: 'The one who starts',
+      sub: 'A line.',
+      pages: BOOK.pages,
+      last,
+      after: { title: 'Your questions', render: after },
+      facts: new Map(),
+      place: () => 'link' as const,
+      href: (id: string) => id,
+      still: true,
+      page: 3,
+    });
+    // #then it is the book's fourth and last page, after Then and now
+    await expect.element(page.getByRole('heading', { level: 2, name: 'Your questions' })).toBeVisible();
+    await expect.element(page.getByText('The questions page.')).toBeVisible();
+    await expect.element(page.getByText('4 of 4')).toBeVisible();
+  });
 });
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/ReadingBook.browser.test.ts`
Expected: FAIL: the new test (the fourth page is not there).

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/ReadingBook.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingBook.svelte b/apps/web/src/components/reading/ReadingBook.svelte
index 4a84fbf..573e6d3 100644
--- a/apps/web/src/components/reading/ReadingBook.svelte
+++ b/apps/web/src/components/reading/ReadingBook.svelte
@@ -19,6 +19,8 @@ type Props = {
   notice?: string | null;
   pages: readonly BookPage[];
   last: Snippet;
+  /** One more page after the back matter, as the reading's questions are (own-key comps decision 11). */
+  after?: { title: string; render: Snippet };
   /** The figure that opens a page, by its number ("Then and now" is the last). */
   figure?: Snippet<[number]>;
   page?: number;
@@ -34,6 +36,7 @@ let {
   notice = null,
   pages,
   last,
+  after,
   figure,
   page = $bindable(0),
   facts,
@@ -43,7 +46,7 @@ let {
   still,
 }: Props = $props();
 
-const titles = $derived(pageTitles(pages));
+const titles = $derived([...pageTitles(pages), ...(after ? [after.title] : [])]);
 let heading = $state<HTMLElement | null>(null);
 let leaf = $state<HTMLElement | null>(null);
 let sheet = $state<HTMLElement | null>(null);
@@ -108,7 +111,7 @@ function key(event: KeyboardEvent): void {
       {#if page < pages.length}
         <Prose blocks={pages[page]?.blocks ?? []} {facts} {place} {href} {unchecked} />
       {:else}
-        {@render last()}
+        {#if page === pages.length}{@render last()}{:else}{@render after?.render()}{/if}
       {/if}
     </div>
   {/key}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/ReadingBook.browser.test.ts`
Expected: PASS on Chromium and WebKit. (26 tests in this run: 13 on each browser)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/ReadingBook.browser.test.ts apps/web/src/components/reading/ReadingBook.svelte; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/ReadingBook.browser.test.ts apps/web/src/components/reading/ReadingBook.svelte
git commit -m "feat(web): the book turns on past Then and now to one more page" -m "Own-key comps decision 11: a reading's questions are its last page, after Then and now, counted and turned to as every page is." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 4: A kept reading answers follow-ups

Spec §7. The open reading's last page is `FollowUps`, listed in the contents after "Then and now". `ask` sends the reading's prompt (its own, or the one rebuilt for an imported or no-prompt reading), the reading, the thread so far and the question, as plan 2a's `conversation` builds them, with Task 1's `followUpWith`, and streams the answer in, drawn once a frame. Written to its end, the answer is kept in the reading's thread (`withAnswer`, `save`); stopped or failed, it isn't (the turns stay pairs), and its question waits in the box, a problem said under Ask. Opening another reading or another tab forgetting everything calls an answer off. Ask waits, saying why, until the reading's prompt and IDs are ready: 'Ask waits while this device rebuilds the chart this reading was written for.', or, when this device couldn't rebuild it (the same test as the book's own notice), 'This device couldn't rebuild the chart this reading was written for, so it can't be asked about here.' The keepsake prints the thread as its last page (`threadPage`), and its marks join the notes. The tests pin the header's Review Focus: a refusal, a break after the first words, another reading opened mid-answer, another tab forgetting everything, and a chart that can't be rebuilt. The earlier readings in the contents are dated by their prompt's day, so the test's earlier reading sets `promptDate`.

**Files:**
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Test: `apps/web/src/components/reading/ReadingPage.follow-ups.browser.test.ts`

**Interfaces:**
- Consumes: Tasks 1 to 3; plan 2b's page wiring (`ownChoice`, `keys`, `fetch`, `written`, `NOT_YET`, `streamReply`).
- Produces: The page's `ask(question)` and `openWaits`; the contents' last entry "Your questions"; the keepsake's thread page.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/ReadingPage.follow-ups.browser.test.ts`:

```ts
import '../../styles/global.css';
import { EngineError } from '@yuhd/engine/worker';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT, fakeEngine, NOW, profileOf, storeWith } from '../../lib/chart/testing';
import { KeyRing } from '../../lib/reading/own-key/keys';
import { readingOf } from '../../lib/reading/testing';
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

const event = (name: string, data: unknown): string => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const words = (text: string): string =>
  event('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } });
const ENDED = `${event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } })}${event('message_stop', { type: 'message_stop' })}`;
const ANSWER = 'Begin now: you inform, then act ⟦hd:type:manifestor⟧.';

/**
 * A stand-in Anthropic answering each question with these chunks, kept open after them when `holdOpen`, or refusing
 * with `refuse`'s status before a word.
 */
function anthropic(reply: { chunks?: string[]; holdOpen?: boolean; refuse?: number } = {}) {
  const sent: unknown[] = [];
  /** The signal each answer was asked for with: the visitor's Stop, or the page's own when it goes. */
  const signals: (AbortSignal | null | undefined)[] = [];
  const fetcher = async (request: Request, init?: RequestInit): Promise<Response> => {
    sent.push(await request.clone().json());
    signals.push(init?.signal);
    if (reply.refuse) {
      return Response.json(
        { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
        { status: reply.refuse },
      );
    }
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of reply.chunks ?? [words(ANSWER), ENDED]) controller.enqueue(encoder.encode(chunk));
        if (!reply.holdOpen) controller.close();
        init?.signal?.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')));
      },
    });
    return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
  };
  return { fetcher, sent, signals };
}

const KEPT = (profile: Profile) =>
  readingOf({
    profileId: profile.id,
    text: '# The Deer\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧.',
    prompt: 'the prompt',
    ids: ['hd:type:manifestor'],
    source: { path: 'own-key', provider: 'anthropic', model: 'claude-opus-5-5' },
  });

async function openReading(
  profile: Profile,
  options: {
    fetch: ReturnType<typeof anthropic>['fetcher'];
    keyHeld?: boolean;
    store?: ProfileStore;
    engine?: ReturnType<typeof fakeEngine>;
  },
) {
  const store = options.store ?? (await storeWith([profile]));
  if (!options.store) await store.putReading(KEPT(profile));
  const keys = new KeyRing(memoryStorage());
  if (options.keyHeld ?? true) keys.hold('anthropic', 'sk-ant-api03-test');
  const navigate = vi.fn();
  await render(ReadingPage, {
    openStore: async () => store,
    engine: options.engine ?? fakeEngine(),
    engineVersion: EXACT.engine.version,
    now: () => NOW,
    still: true,
    hash: () => `#${profile.id}`,
    search: () => '',
    afterLoad: async () => {},
    copyText: async () => {},
    printPage: vi.fn(),
    navigate,
    download: vi.fn(),
    reload: vi.fn(),
    replaceHash: vi.fn(),
    timeZone: 'UTC',
    keys,
    fetch: options.fetch,
  });
  await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
  await page.getByRole('button', { name: 'Your questions', exact: true }).click();
  return { store, navigate };
}

const box = () => page.getByRole('textbox', { name: 'Ask about this reading' });
const ask = () => page.getByRole('button', { name: 'Ask', exact: true });
/** The question left in the box. */
const asked = () => (box().element() as HTMLTextAreaElement).value;

describe("a reading's questions", () => {
  it('lists Your questions as the last page, after Then and now', async () => {
    await openReading(profileOf(EXACT), { fetch: anthropic().fetcher });
    await expect.element(page.getByRole('heading', { level: 2, name: 'Your questions' })).toBeVisible();
    const pages = [...document.querySelectorAll('.contents .sections button')].map((b) => b.textContent);
    expect(pages.slice(-2)).toEqual(['Then and now', 'Your questions']);
  });

  it('asks with the reading’s key, sending the prompt, the reading and the question, and keeps the answer in its thread', async () => {
    // #given a kept reading, its Anthropic key held
    const profile = profileOf(EXACT);
    const provider = anthropic();
    const { store } = await openReading(profile, { fetch: provider.fetcher });
    // #when the visitor asks a question
    await box().fill('And should I begin now?');
    await ask().click();
    // #then the answer is shown and kept, asked as the prompt, the reading, then the question
    await expect.element(page.getByText('You asked, December 18')).toBeVisible();
    const [kept] = await store.readings(profile.id);
    const sent = provider.sent[0] as { messages: { role: string; content: string }[] };
    expect([kept?.thread.map((t) => [t.role, t.text]), sent.messages.map((m) => m.role)]).toEqual([
      [
        ['visitor', 'And should I begin now?'],
        ['reader', ANSWER],
      ],
      ['user', 'assistant', 'user'],
    ]);
    expect(sent.messages[0]?.content).toBe('the prompt');
  });

  it('sends the thread so far with the next question, its turns alternating', async () => {
    const profile = profileOf(EXACT);
    const provider = anthropic();
    await openReading(profile, { fetch: provider.fetcher });
    await box().fill('First?');
    await ask().click();
    await expect.element(box()).toHaveValue('');
    await box().fill('Second?');
    await ask().click();
    await expect.poll(() => provider.sent.length).toBe(2);
    const second = provider.sent[1] as { messages: { role: string }[] };
    expect(second.messages.map((m) => m.role)).toEqual(['user', 'assistant', 'user', 'assistant', 'user']);
  });

  it('keeps nothing of an answer the visitor stopped, and keeps the question in the box', async () => {
    const profile = profileOf(EXACT);
    const { store } = await openReading(profile, {
      fetch: anthropic({ chunks: [words('Begin ')], holdOpen: true }).fetcher,
    });
    await box().fill('And now?');
    await ask().click();
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect.element(ask()).toBeEnabled();
    await expect.element(box()).toHaveValue('And now?');
    expect((await store.readings(profile.id))[0]?.thread).toEqual([]);
  });

  it('says what went wrong under Ask when the provider refuses, keeping the question and nothing in the thread', async () => {
    const profile = profileOf(EXACT);
    const { store } = await openReading(profile, { fetch: anthropic({ refuse: 401 }).fetcher });
    await box().fill('And now?');
    await ask().click();
    await expect.element(page.getByText(/^Anthropic didn’t accept this key\./)).toBeVisible();
    expect([asked(), (await store.readings(profile.id))[0]?.thread]).toEqual(['And now?', []]);
  });

  it('keeps nothing of an answer that broke after its first words, and says why under Ask', async () => {
    // #given an answer that breaks after its first words, the provider overloaded
    const broke = event('error', { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } });
    const profile = profileOf(EXACT);
    const { store } = await openReading(profile, { fetch: anthropic({ chunks: [words('Begin '), broke] }).fetcher });
    await box().fill('And now?');
    await ask().click();
    // #then the problem is said, the question waits in the box, and the thread keeps its turns in pairs
    await expect.element(page.getByText('Anthropic couldn’t answer just now. Try again in a minute.')).toBeVisible();
    expect([asked(), (await store.readings(profile.id))[0]?.thread]).toEqual(['And now?', []]);
  });

  it('calls an answer off when the visitor opens another reading, keeping it on neither', async () => {
    // #given two kept readings, a question asked of the later one and its answer still coming
    const profile = profileOf(EXACT);
    const store = await storeWith([profile]);
    const earlier = readingOf({ profileId: profile.id, promptDate: '2026-12-10', text: '# Earlier\n\nYou wait.' });
    await store.putReading({ ...earlier, createdAt: '2026-12-10T10:00:00.000Z', keptAt: '2026-12-10T10:05:00.000Z' });
    await store.putReading(KEPT(profile));
    const provider = anthropic({ chunks: [words('Begin ')], holdOpen: true });
    await openReading(profile, { fetch: provider.fetcher, store });
    await box().fill('And now?');
    await ask().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    // #when the visitor opens the earlier reading
    await page.getByRole('button', { name: /^December 10, 2026/ }).click();
    await expect.element(page.getByRole('heading', { level: 1, name: 'Earlier' })).toBeVisible();
    // #then the answer's request was called off, and neither reading kept it
    const threads = (await store.readings(profile.id)).map((r) => r.thread);
    expect([provider.signals.at(-1)?.aborted, threads]).toEqual([true, [[], []]]);
  });

  it('calls an answer off and goes home when another tab forgets everything', async () => {
    const profile = profileOf(EXACT);
    const provider = anthropic({ chunks: [words('Begin ')], holdOpen: true });
    const { navigate } = await openReading(profile, { fetch: provider.fetcher });
    await box().fill('And now?');
    await ask().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    announce({ type: 'forgotten' });
    await expect.poll(() => navigate.mock.calls).toEqual([['/#forgotten']]);
    expect(provider.signals.at(-1)?.aborted).toBe(true);
  });

  it("says a reading can't be asked about here when this device couldn't rebuild the chart it was written for", async () => {
    // #given a reading with no IDs on a device whose engine can't start
    const engine = fakeEngine();
    engine.failNext(new EngineError('wasm-load-failed', 'blocked'));
    const profile = profileOf(EXACT, { envelope: null });
    const store = await storeWith([profile]);
    await store.putReading({ ...KEPT(profile), ids: null });
    await openReading(profile, { fetch: anthropic().fetcher, store, engine });
    // #then its last page says why Ask waits for good
    await expect.element(page.getByText(/so it can't be asked about here\.$/)).toBeVisible();
  });

  it('says how to ask when no key is held', async () => {
    await openReading(profileOf(EXACT), { fetch: anthropic().fetcher, keyHeld: false });
    await expect.element(page.getByText(/To ask, write with your own key/)).toBeVisible();
  });

  it('prints the questions and their answers in the keepsake, after the reading', async () => {
    const profile = profileOf(EXACT);
    const store = await storeWith([profile]);
    const answered = {
      ...KEPT(profile),
      thread: [
        { role: 'visitor' as const, text: 'What about Saturn?', at: '2026-12-18T00:06:00.000Z' },
        { role: 'reader' as const, text: 'You begin things ⟦hd:type:manifestor⟧.', at: '2026-12-18T00:06:20.000Z' },
      ],
    };
    await store.putReading(answered);
    await openReading(profile, { fetch: anthropic().fetcher, store });
    const keepsake = document.querySelector('.keepsake')?.textContent ?? '';
    expect([keepsake.includes('Your questions'), keepsake.includes('What about Saturn?')]).toEqual([true, true]);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/ReadingPage.follow-ups.browser.test.ts`
Expected: FAIL: every test: the book has no Your questions page yet.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index 31943fa..2ff0a6c 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -29,6 +29,7 @@ import {
 } from '../../lib/reading/menu';
 import { type Place, placeNow, promptFacts, readingFacts } from '../../lib/reading/notes';
 import { type OwnKeyChoice, ownKeyChoice } from '../../lib/reading/own-key/choice';
+import { followUpWith, threadPage, withAnswer } from '../../lib/reading/own-key/follow-ups';
 import { KeyRing } from '../../lib/reading/own-key/keys';
 import { adapterFor, endpointFor, listModels } from '../../lib/reading/own-key/models';
 import { finishSignIn, signInCode, startSignIn } from '../../lib/reading/own-key/openrouter';
@@ -73,6 +74,7 @@ import EngineFailure from '../chart/EngineFailure.svelte';
 import Gather from '../chart/Gather.svelte';
 import BackMatter from './BackMatter.svelte';
 import Contents from './Contents.svelte';
+import FollowUps, { type Answering } from './FollowUps.svelte';
 import FrontisChannels from './FrontisChannels.svelte';
 import FrontisChapter from './FrontisChapter.svelte';
 import FrontisCharts from './FrontisCharts.svelte';
@@ -154,6 +156,9 @@ let {
 
 const CHECKING = "Checking this reading's tags on this device…";
 const CANT_CHECK = "This device couldn't rebuild the chart this reading was written for, so its tags weren't checked.";
+const ASK_WAITS = 'Ask waits while this device rebuilds the chart this reading was written for.';
+const CANT_ASK =
+  "This device couldn't rebuild the chart this reading was written for, so it can't be asked about here.";
 /** How long a copied prompt keeps the menu in front: a visitor back within a day has come to paste its reading. */
 const WAITING_LEADS_MS = 86_400_000;
 const KEPT_NOTE =
@@ -219,6 +224,9 @@ let ownReady = $state(false);
 let ownProblem = $state.raw<{ preset: string; problem: Problem } | null>(null);
 /** A key is held for the last choice: the own-key section leads the menu's foot. */
 let keyLeads = $state(false);
+/** The answer to a follow-up being written, or the last one's problem (spec §7, comps decision 11). */
+let followAnswer = $state.raw<Answering | null>(null);
+let followStop: AbortController | null = null;
 
 const today = $derived(localDate(now(), timeZone));
 const age = $derived(profile ? ageOn(profile.details.date, today) : 0);
@@ -256,11 +264,27 @@ const foundIn = (blocks: readonly Block[]): string[] =>
 const promptOf = (reading: ReadingRecord): string | null =>
   (reading.imported ? null : reading.prompt) ?? rebuilt.get(reading.id) ?? null;
 const openPrompt = $derived(open ? promptOf(open) : null);
+/** The reading's thread as a page, for the keepsake, its tags checked against the reading's IDs. */
+const openThread = $derived(open && openIds ? threadPage(open.thread, openIds) : null);
 const openFacts = $derived(
   open && openBook
-    ? readingFacts(openPrompt, chartPrompt, foundIn(openBook.pages.flatMap((p) => p.blocks)))
+    ? readingFacts(
+        openPrompt,
+        chartPrompt,
+        foundIn([...openBook.pages, ...(openThread ? [openThread] : [])].flatMap((p) => p.blocks)),
+      )
     : new Map(),
 );
+/** What the open reading's next question is asked with: its own key, or the visitor's choice; null with no key. */
+const openAsking = $derived(open ? followUpWith(open, ownChoice, keys) : null);
+/** Why the open reading can't be asked about yet, or on this device at all; null once its prompt and IDs are ready. */
+const openWaits = $derived(
+  !open || (openPrompt !== null && open.ids !== null)
+    ? null
+    : unchecked.has(open.id) || status === 'failed'
+      ? CANT_ASK
+      : ASK_WAITS,
+);
 const writingIds = $derived(asking ? new Set(asking.made.ids) : new Set<string>());
 const writingBook = $derived(asking ? bookOf(parseReading(shownText(asking.state.text), writingIds)) : null);
 const writingLive = $derived(asking !== null && asking.state.ended === null && asking.state.problem === null);
@@ -330,6 +354,10 @@ function writingLine(current: Asking): string {
 }
 
 function openReading(id: string, note: string | null = null): void {
+  // An answer being written belongs to the reading it was asked of.
+  followStop?.abort();
+  followStop = null;
+  followAnswer = null;
   openId = id;
   pasted = false;
   page = 0;
@@ -756,6 +784,47 @@ function writeAgain(): void {
   if (asking) void write(asking.asked, asking.request);
 }
 
+/**
+ * Asks the open reading a follow-up (spec §7): its prompt, the reading and its thread so far, then the question, sent
+ * with the reading's own key or the visitor's choice. Written to its end, the answer is kept in the reading's thread;
+ * a stopped or failed one is not, and its question waits in the box.
+ */
+async function ask(question: string): Promise<void> {
+  const reading = open;
+  const asking = openAsking;
+  const prompt = reading ? promptOf(reading) : null;
+  if (!reading || !asking || prompt === null || forgotten) return;
+  followStop?.abort();
+  const stop = new AbortController();
+  followStop = stop;
+  const askedAt = now();
+  let state = NOT_YET;
+  let frame = 0;
+  followAnswer = { question, text: '', live: true, problem: null };
+  const show = (): void => {
+    frame = 0;
+    if (followStop === stop) followAnswer = { question, text: state.text, live: true, problem: null };
+  };
+  const turns = conversation(prompt, { reading: reading.text, thread: reading.thread, question });
+  const endpoint = endpointFor(asking.preset, asking.key);
+  const options = { signal: stop.signal, fetch: fetcher };
+  for await (const part of streamReply(adapterFor(asking.preset), endpoint, asking.model, turns, options)) {
+    if (followStop !== stop) return;
+    state = written(state, part);
+    if (!frame) frame = requestAnimationFrame(show);
+  }
+  cancelAnimationFrame(frame);
+  if (followStop !== stop) return;
+  followStop = null;
+  if (state.ended === 'done' && state.text.trim() !== '') {
+    followAnswer = null;
+    await save(withAnswer(reading, question, state.text, askedAt, now()));
+    return;
+  }
+  const problem = state.ended === 'stopped' ? null : (state.problem ?? { kind: 'unavailable' as const, said: null });
+  followAnswer = { question, text: '', live: false, problem };
+}
+
 async function chooseOwn(choice: OwnKeyChoice): Promise<void> {
   ownChoice = choice;
   try {
@@ -863,6 +932,7 @@ onMount(() => {
     // Forgetting everything is a promise: this tab goes home, and never writes a reading it held back.
     forgotten = true;
     asking?.stop.abort();
+    followStop?.abort();
     navigate('/#forgotten');
   });
   void load();
@@ -899,6 +969,24 @@ onMount(() => {
   {/if}
 {/snippet}
 
+{#snippet questions()}
+  {#if open}
+    <FollowUps
+      thread={open.thread}
+      ids={openIds ?? new Set()}
+      facts={openFacts}
+      {place}
+      {href}
+      asking={openAsking}
+      answer={followAnswer}
+      waiting={openWaits}
+      onask={(question) => void ask(question)}
+      onstop={() => followStop?.abort()}
+      {timeZone}
+    />
+  {/if}
+{/snippet}
+
 {#snippet back()}
   {#if open}
     <BackMatter
@@ -1010,7 +1098,7 @@ onMount(() => {
         pages={asking && writingBook
           ? writingBook.pages.map((p, i) => p.title ?? (i === 0 ? 'Opening' : `Page ${i + 1}`))
           : openBook
-            ? pageTitles(openBook.pages)
+            ? [...pageTitles(openBook.pages), 'Your questions']
             : []}
         coming={asking && writingBook ? plannedPages(asking.request).slice(Math.max(1, writingBook.pages.length)) : []}
         current={asking ? writingPage : page}
@@ -1062,6 +1150,7 @@ onMount(() => {
               notice={open.ids === null ? (unchecked.has(open.id) || status === 'failed' ? CANT_CHECK : CHECKING) : notice}
               pages={openBook.pages}
               last={back}
+              after={{ title: 'Your questions', render: questions }}
               {figure}
               facts={openFacts}
               {place}
@@ -1120,7 +1209,7 @@ onMount(() => {
     title={openBook.title ?? 'Your reading'}
     cover={`A reading of ${name}'s birth moment, ${birthDate(profile.details.date)} in ${profile.details.place.label}`}
     kept={`Kept ${keptOn(open)}${open.stoppedEarly ? ' · stopped early' : ''}`}
-    pages={openBook.pages}
+    pages={[...openBook.pages, ...(openThread ? [openThread] : [])]}
     facts={openFacts}
     colophon={colophonLine(open, open.ids ? countCitations(checkCitations(open.text, new Set(open.ids))) : null)}
   />
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/ReadingPage.follow-ups.browser.test.ts`
Expected: PASS on Chromium and WebKit. (22 tests in this run: 11 on each browser)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/ReadingPage.follow-ups.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/ReadingPage.follow-ups.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte
git commit -m "feat(web): a kept reading answers follow-ups on its last page, Your questions" -m "Spec 7: a follow-up sends the prompt, the reading and the thread so far, then the question, with the reading's own key or the visitor's choice; the answer streams in and, written to its end, is kept in the reading's thread, checked against its saved IDs. A stopped, refused or broken answer isn't kept and its question waits in the box; opening another reading or another tab forgetting everything calls it off; Ask says why it waits while the reading's chart is rebuilt, or when it can't be. The contents list Your questions after Then and now, and the printed keepsake carries the thread after the reading (own-key comps decision 11)." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 5: Part 1's minor: a reading's notes and year wait for its own chart

Part 1's deferred minor 6: "until the rebuild answers, or if it fails, an imported or no-prompt reading's notes and year figure come from today's chart with no sign." While a reading's own prompt is still being rebuilt, its facts are named by their IDs alone (`readingFacts` gets no chart prompt) and its year figure is left out; once the rebuild answers, both come from its own chart, as Part 1 built. The fake engine gains `unanswered`, moments whose year never answers, as a rebuild on its way doesn't. The notes test waits until today's year has been asked for: before that the page has no chart of today's to borrow names from, and the test would pass for the wrong reason.

**Files:**
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Test: `apps/web/src/components/reading/ReadingPage.browser.test.ts`, `apps/web/src/lib/chart/testing.ts`

**Interfaces:**
- Consumes: Part 1's `promptOf`, `readingFacts`, `yearEvents`, `fakeEngine`.
- Produces: `fakeEngine` option `unanswered?: readonly string[]`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/ReadingPage.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.browser.test.ts b/apps/web/src/components/reading/ReadingPage.browser.test.ts
index 2b63bd3..77cf597 100644
--- a/apps/web/src/components/reading/ReadingPage.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.browser.test.ts
@@ -642,6 +642,43 @@ describe('the reading page', () => {
     await expect.element(page.getByRole('button', { name: /^BaZi: This year: 戊戌/ })).toBeVisible();
   });
 
+  it("names an imported reading's facts by their IDs while its own chart is rebuilt, never from today's chart", async () => {
+    // #given a reading from a file, whose chart's rebuild hasn't answered yet
+    const profile = profileOf(EXACT);
+    const imported = {
+      ...kept(profile, 'From a file', '2026-12-10T10:00:00.000Z'),
+      imported: true as const,
+      asOfUtc: '2026-12-10T10:00:00.000Z',
+    };
+    const engine = fakeEngine({ unanswered: ['2026-12-10T10:00:00.000Z'] });
+    await openPage(profile, { readings: [imported], engine });
+    // #then, once today's chart is worked out, its tag still isn't named as today's chart names it
+    await expect.element(page.getByRole('heading', { level: 1, name: 'From a file' })).toBeVisible();
+    await expect.poll(() => engine.calls.timing.includes(NOW.toISOString())).toBe(true);
+    await new Promise((resolve) => setTimeout(resolve, 300));
+    const mark = document.querySelector('.prose .pt');
+    expect(mark?.getAttribute('aria-label')).not.toMatch(/^Human Design: Type: Manifestor/);
+  });
+
+  it('draws no year figure for an imported reading until the year it was written for is rebuilt', async () => {
+    // #given an imported reading that asked about the year ahead, its rebuild not answered
+    const profile = profileOf(EXACT);
+    const imported = {
+      ...kept(profile, 'From a file', '2026-12-10T10:00:00.000Z'),
+      imported: true as const,
+      asOfUtc: '2026-12-10T10:00:00.000Z',
+      request: { ticks: ['year' as const], voice: 'gentle' as const, question: '', child: false },
+      text: '# From a file\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧.\n\n## The year ahead\n\nA turn ⟦hd:type:manifestor⟧.',
+    };
+    await openPage(profile, { readings: [imported], engine: fakeEngine({ unanswered: ['2026-12-10T10:00:00.000Z'] }) });
+    await expect.element(page.getByRole('heading', { level: 1, name: 'From a file' })).toBeVisible();
+    // #when the visitor turns to the year's page
+    await page.getByRole('button', { name: 'The year ahead', exact: true }).click();
+    await expect.element(page.getByRole('heading', { level: 2, name: 'The year ahead' })).toBeVisible();
+    // #then no year figure is drawn from today's year
+    expect(document.querySelector('figure.year')).toBeNull();
+  });
+
   it("lights a checked paste's bodies on the band, so its tags fly to bodies on the screen", async () => {
     // #given the menu, with no question chosen, and its band placed
     const profile = profileOf(EXACT);
```

`apps/web/src/lib/chart/testing.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/chart/testing.ts b/apps/web/src/lib/chart/testing.ts
index 17e7a18..bf19748 100644
--- a/apps/web/src/lib/chart/testing.ts
+++ b/apps/web/src/lib/chart/testing.ts
@@ -115,7 +115,9 @@ function envelopeFor(input: BirthInput, conventions: ConventionsOverride): Chart
  * so is every answer still on its way when the engine is reset or terminated. A year is TIMING unless `timings` holds
  * one for the moment asked about.
  */
-export function fakeEngine(options: { timings?: Readonly<Record<string, TimingReport>> } = {}): FakeEngine {
+export function fakeEngine(
+  options: { timings?: Readonly<Record<string, TimingReport>>; unanswered?: readonly string[] } = {},
+): FakeEngine {
   const calls: EngineCalls = { chart: [], sensitivity: 0, timing: [], positions: [] };
   const latest = { chart: 0, sensitivity: 0, timing: 0, positions: 0 };
   const failures: Error[] = [];
@@ -154,6 +156,8 @@ export function fakeEngine(options: { timings?: Readonly<Record<string, TimingRe
     },
     timing: (_envelope, asOfUtc) => {
       calls.timing.push(asOfUtc);
+      // A year asked for as of one of these moments never answers, as a rebuild still on its way doesn't.
+      if (options.unanswered?.includes(asOfUtc)) return new Promise<never>(() => {});
       return answer('timing', options.timings?.[asOfUtc] ?? TIMING);
     },
     positions: (utc, bodies) => {
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/ReadingPage.browser.test.ts`
Expected: FAIL: the two new tests (a mark named as today's chart names it; a year figure drawn from today's year).

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index 2ff0a6c..fb4424f 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -270,7 +270,8 @@ const openFacts = $derived(
   open && openBook
     ? readingFacts(
         openPrompt,
-        chartPrompt,
+        // A reading whose own chart is still being rebuilt is named by its IDs alone, never by today's chart.
+        openPrompt === null ? '' : chartPrompt,
         foundIn([...openBook.pages, ...(openThread ? [openThread] : [])].flatMap((p) => p.blocks)),
       )
     : new Map(),
@@ -319,12 +320,11 @@ const starsLine = $derived(
       : `Its constellation: ${constellation.seen} of ${constellation.all} star${constellation.all === 1 ? '' : 's'} so far`,
 );
 const frontis = $derived(openBook && envelope ? frontispieces(openBook.pages, open?.request ?? null, envelope) : []);
-/** The year a reading was written for, as its prompt gives it; today's year until a rebuilt one is ready. */
-const year = $derived(
-  open && openPrompt
-    ? { events: yearEvents(openPrompt), asOfUtc: open.asOfUtc }
-    : { events: yearEvents(chartPrompt), asOfUtc: timing?.asOfUtc ?? open?.asOfUtc ?? '' },
-);
+/**
+ * The year a reading was written for, as its own prompt gives it; none for a reading whose chart is still being
+ * rebuilt, never today's year in its place (Part 1's deferred minor 6).
+ */
+const year = $derived(open && openPrompt ? { events: yearEvents(openPrompt), asOfUtc: open.asOfUtc } : null);
 /** The found tags of a page, for the parts of its figure they light. */
 const foundOn = (at: number): string[] => foundIn(openBook?.pages[at]?.blocks ?? []);
 const name = $derived(profile ? displayName(profile) : '');
@@ -959,7 +959,7 @@ onMount(() => {
       <FrontisChannels {envelope} />
     {:else if shown.kind === 'chapter' && open}
       <FrontisChapter {envelope} asOfUtc={open.asOfUtc} />
-    {:else if shown.kind === 'year'}
+    {:else if shown.kind === 'year' && year}
       <FrontisYear events={year.events} asOfUtc={year.asOfUtc} cited={new Set(foundOn(at))} />
     {:else if shown.kind === 'question'}
       <FrontisQuestion text={shown.text} />
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/ReadingPage.browser.test.ts`
Expected: PASS on Chromium and WebKit. (94 tests in this run: 47 on each browser)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/chart/testing.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/chart/testing.ts
git commit -m "fix(web): a reading's notes and year wait for its own chart, never today's" -m "Part 1's deferred minor 6: until the chart an imported or no-prompt reading was written for is rebuilt, its facts are named by their IDs alone and its year figure is left out, where today's chart and year stood in with no sign. The fake engine can leave a year unanswered, as a rebuild on its way is." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 6: The menu's choices across OpenRouter's sign-in

Plan 2b's ruling, carried: "the menu's choices aren't carried across OpenRouter's sign-in — the pending entry could carry them." They do now: Connect OpenRouter hands the menu's request to `startSignIn`, it rides with the verifier in the tab's storage, and back from the sign-in the menu holds the questions, voice and question of the visitor's own as they left them. Read back, a request is kept only when every part is one the menu could have made (known questions, a known voice, a question within 500 characters).

**Files:**
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Modify: `apps/web/src/lib/reading/own-key/openrouter.ts`
- Test: `apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts`, `apps/web/src/lib/reading/own-key/openrouter.test.ts`

**Interfaces:**
- Consumes: Plan 2a's `startSignIn`, `finishSignIn`; plan 2b's page wiring (`menuTicks`, `menuVoice`, `menuQuestion`); `isTickId`, `isVoice`, `QUESTION_MAX` (`menu.ts`).
- Produces: `SignInOptions.request`, `FinishedSignIn.request` in `openrouter.ts`; the page's `connect(remember, request)`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts b/apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts
index 805d662..4d20c70 100644
--- a/apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts
@@ -424,6 +424,27 @@ describe('the reading page, with your own key', () => {
       await expect.element(page.getByText('OpenRouter · Anthropic: Claude Opus 5.5')).toBeVisible();
     });
 
+    it("carries the menu's choices to the sign-in and back, so the visitor needn't choose again", async () => {
+      // #given a question chosen, a voice, one of their own, and OpenRouter connected from there
+      const profile = profileOf(EXACT);
+      const { navigate } = await openPage(profile, { fetch: openRouter().fetcher });
+      await expect.element(copyButton()).toBeEnabled();
+      await page.getByRole('button', { name: /^Your gifts/ }).click();
+      await page.getByText(/straight talk/i).click();
+      await page.getByRole('textbox', { name: /question of your own/i }).fill('Why now?');
+      await page.getByRole('button', { name: 'OpenRouter', exact: true }).click();
+      await page.getByRole('button', { name: 'Connect OpenRouter' }).click();
+      await expect.poll(() => navigate.mock.calls.length).toBe(1);
+      // #when OpenRouter sends the visitor back
+      document.body.replaceChildren();
+      await openPage(profile, { fetch: openRouter().fetcher, search: '?code=abc-123', hash: '' });
+      // #then the menu holds the choices made before
+      await expect.element(page.getByText('OpenRouter · Anthropic: Claude Opus 5.5')).toBeVisible();
+      await expect.element(page.getByRole('button', { name: /^Your gifts/ })).toHaveAttribute('aria-pressed', 'true');
+      await expect.element(page.getByRole('radio', { name: /straight talk/i })).toBeChecked();
+      await expect.element(page.getByRole('textbox', { name: /question of your own/i })).toHaveValue('Why now?');
+    });
+
     it('says so, and sends nothing, for a code this tab never asked for', async () => {
       const profile = profileOf(EXACT);
       const provider = openRouter();
```

`apps/web/src/lib/reading/own-key/openrouter.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/own-key/openrouter.test.ts b/apps/web/src/lib/reading/own-key/openrouter.test.ts
index fe4b26c..1b72aee 100644
--- a/apps/web/src/lib/reading/own-key/openrouter.test.ts
+++ b/apps/web/src/lib/reading/own-key/openrouter.test.ts
@@ -92,10 +92,38 @@ describe('Remember on this device, across the trip', () => {
       key: 'sk-or-v1-new',
       profileId: PROFILE,
       remember: true,
+      request: null,
     });
   });
 });
 
+describe("the menu's choices, across the trip", () => {
+  const request = { ticks: ['gifts', 'year'], voice: 'straight', question: 'Why now?', child: false } as const;
+
+  it("carries the menu's request to OpenRouter and back, so the visitor needn't choose again", async () => {
+    const storage = memoryStorage();
+    await startSignIn(PROFILE, CALLBACK, { storage, request: { ...request, ticks: [...request.ticks] } });
+    const fetcher = async (): Promise<Response> => Response.json({ key: 'sk-or-v1-new' });
+    const finished = await finishSignIn('abc-123', { storage, fetch: fetcher });
+    expect(finished.ok && finished.request).toEqual({ ...request, ticks: ['gifts', 'year'] });
+  });
+
+  it('reads a request it can’t trust as none: an unknown question, voice, or one too long', async () => {
+    const storage = memoryStorage();
+    await startSignIn(PROFILE, CALLBACK, { storage });
+    const kept = JSON.parse(storage.getItem(SIGN_IN_ITEM) ?? '{}');
+    storage.setItem(
+      SIGN_IN_ITEM,
+      JSON.stringify({
+        ...kept,
+        request: { ticks: ['nope'], voice: 'shouting', question: 'x'.repeat(900), child: false },
+      }),
+    );
+    const finished = await finishSignIn('abc-123', { storage, fetch: async () => Response.json({ key: 'k' }) });
+    expect(finished.ok && finished.request).toBeNull();
+  });
+});
+
 describe('signInCode', () => {
   it("reads the code OpenRouter's sign-in returns in the address, and nothing else", () => {
     expect([signInCode('?code=abc-123'), signInCode(''), signInCode('?other=1')]).toEqual(['abc-123', null, null]);
@@ -121,7 +149,7 @@ describe('finishSignIn', () => {
     const finished = await finishSignIn('abc-123', { storage, fetch: fetcher });
     // #then the code is traded for the key, for the profile the sign-in started from
     expect([finished, sent[0]?.method, sent[0]?.url, await sent[0]?.json(), storage.getItem(SIGN_IN_ITEM)]).toEqual([
-      { ok: true, key: 'sk-or-v1-new', profileId: PROFILE, remember: false },
+      { ok: true, key: 'sk-or-v1-new', profileId: PROFILE, remember: false, request: null },
       'POST',
       OPENROUTER_KEYS,
       { code: 'abc-123', code_verifier: verifier, code_challenge_method: 'S256' },
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/openrouter.test.ts && pnpm exec vitest run --project browser src/components/reading/ReadingPage.own-key.browser.test.ts`
Expected: FAIL: the request-across-the-trip tests; the `&&` stops there. Run alone, the page test fails too.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index fb4424f..0081493 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -403,15 +403,23 @@ async function backFromSignIn(): Promise<string | null> {
   }
   if (finished.remember) keys.remember('openrouter', finished.key);
   else keys.hold('openrouter', finished.key);
+  if (finished.request) {
+    menuTicks = [...finished.request.ticks];
+    menuVoice = finished.request.voice;
+    menuQuestion = finished.request.question;
+  }
   replaceHash(`/reading#${finished.profileId}`);
   return finished.profileId;
 }
 
-/** Connect OpenRouter: off to its sign-in, which comes back to this page with a code for this profile's key. */
-async function connect(remember: boolean): Promise<void> {
+/**
+ * Connect OpenRouter: off to its sign-in, which comes back to this page with a code for this profile's key, and with
+ * the menu's choices as they were, so the visitor needn't choose again.
+ */
+async function connect(remember: boolean, request: ReadingRequest): Promise<void> {
   if (!profile) return;
   try {
-    navigate(await startSignIn(profile.id, `${location.origin}/reading`, { remember }));
+    navigate(await startSignIn(profile.id, `${location.origin}/reading`, { remember, request }));
   } catch (error) {
     console.warn('yuhd: the OpenRouter sign-in could not start', error);
     trouble =
@@ -1011,7 +1019,7 @@ onMount(() => {
     quiet={pasted}
     onready={(ready) => (ownReady = ready)}
     onwrite={(asked) => void write(asked, request())}
-    onconnect={(remember) => void connect(remember)}
+    onconnect={(remember) => void connect(remember, request())}
     onchoose={(choice) => void chooseOwn(choice)}
   />
 {/snippet}
```

`apps/web/src/lib/reading/own-key/openrouter.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/own-key/openrouter.ts b/apps/web/src/lib/reading/own-key/openrouter.ts
index cf4b7b8..e66ad7e 100644
--- a/apps/web/src/lib/reading/own-key/openrouter.ts
+++ b/apps/web/src/lib/reading/own-key/openrouter.ts
@@ -1,3 +1,4 @@
+import { isTickId, isVoice, QUESTION_MAX, type ReadingRequest } from '../menu.ts';
 import { storageOr } from './keys.ts';
 import type { Fetcher } from './reply.ts';
 
@@ -14,11 +15,12 @@ export const SIGN_IN_LIMIT_USD = 5;
 export const SIGN_IN_KEY_LABEL = 'yuhd.com readings';
 
 /** `storage` is this tab's sessionStorage by default; null is a tab that keeps nothing, as a blocked browser's is. */
-export type SignInOptions = { storage?: Storage | null; fetch?: Fetcher; remember?: boolean };
+export type SignInOptions = { storage?: Storage | null; fetch?: Fetcher; remember?: boolean; request?: ReadingRequest };
 export type FinishedSignIn =
-  { ok: true; key: string; profileId: string; remember: boolean } | { ok: false; problem: string };
-/** What the trip carries: the verifier, the profile it started from, and whether the key is to be remembered. */
-type Pending = { verifier: string; profileId: string; remember: boolean };
+  | { ok: true; key: string; profileId: string; remember: boolean; request: ReadingRequest | null }
+  | { ok: false; problem: string };
+/** What the trip carries: the verifier, the profile it started from, Remember, and the menu's request as it was. */
+type Pending = { verifier: string; profileId: string; remember: boolean; request: ReadingRequest | null };
 
 const base64url = (bytes: Uint8Array): string =>
   btoa(String.fromCharCode(...bytes))
@@ -58,10 +60,10 @@ function keepPending(storage: Storage | null, pending: Pending): void {
 export async function startSignIn(
   profileId: string,
   callbackUrl: string,
-  { storage = storageOr(() => globalThis.sessionStorage) ?? null, remember = false }: SignInOptions = {},
+  { storage = storageOr(() => globalThis.sessionStorage) ?? null, remember = false, request }: SignInOptions = {},
 ): Promise<string> {
   const verifier = verifierFrom();
-  const pending: Pending = { verifier, profileId, remember };
+  const pending: Pending = { verifier, profileId, remember, request: request ?? null };
   keepPending(storage, pending);
   const address = new URL(OPENROUTER_AUTH);
   address.searchParams.set('callback_url', callbackUrl);
@@ -77,15 +79,24 @@ export function signInCode(search: string): string | null {
   return new URLSearchParams(search).get('code') || null;
 }
 
+/** The menu's request read back from the tab's storage: none unless every part is one the menu could have made. */
+function requestFrom(value: unknown): ReadingRequest | null {
+  if (typeof value !== 'object' || value === null) return null;
+  const { ticks, voice, question, child } = value as Record<string, unknown>;
+  if (!Array.isArray(ticks) || !ticks.every(isTickId) || !isVoice(voice) || typeof child !== 'boolean') return null;
+  if (typeof question !== 'string' || question.length > QUESTION_MAX) return null;
+  return { ticks, voice, question, child };
+}
+
 function takePending(storage: Storage | null): Pending | null {
   try {
     const raw = storage?.getItem(SIGN_IN_ITEM);
     storage?.removeItem(SIGN_IN_ITEM);
     const parsed: unknown = JSON.parse(raw ?? 'null');
     if (typeof parsed !== 'object' || parsed === null) return null;
-    const { verifier, profileId, remember } = parsed as Record<string, unknown>;
+    const { verifier, profileId, remember, request } = parsed as Record<string, unknown>;
     if (typeof verifier !== 'string' || typeof profileId !== 'string') return null;
-    return { verifier, profileId, remember: remember === true };
+    return { verifier, profileId, remember: remember === true, request: requestFrom(request) };
   } catch {
     // A damaged entry is a sign-in this tab can't finish: the visitor connects again.
     return null;
@@ -119,6 +130,6 @@ export async function finishSignIn(
   const body: unknown = response.ok ? await response.json().catch(() => null) : null;
   const key = typeof body === 'object' && body !== null ? (body as Record<string, unknown>)['key'] : undefined;
   return typeof key === 'string' && key !== ''
-    ? { ok: true, key, profileId: pending.profileId, remember: pending.remember }
+    ? { ok: true, key, profileId: pending.profileId, remember: pending.remember, request: pending.request }
     : { ok: false, problem: 'OpenRouter didn’t finish the sign-in. Connect OpenRouter again.' };
 }
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/openrouter.test.ts && pnpm exec vitest run --project browser src/components/reading/ReadingPage.own-key.browser.test.ts`
Expected: PASS, then PASS on Chromium and WebKit (14 tests in the node run, then 46 in the browser run, 23 on each browser)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/own-key/openrouter.test.ts apps/web/src/lib/reading/own-key/openrouter.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/ReadingPage.own-key.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/own-key/openrouter.test.ts apps/web/src/lib/reading/own-key/openrouter.ts
git commit -m "feat(web): the menu's choices go to OpenRouter's sign-in and come back" -m "Plan 2b's ruling, carried: a visitor who chose their questions, a voice and one of their own before connecting OpenRouter comes back to the menu as they left it; the choices ride with the sign-in's verifier in the tab's storage and are read back only when every part is one the menu could have made." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 7: A follow-up end to end

Spec §8.2, on the built site: a reading written with a stand-in Anthropic key is asked a question on its last page, the answer is kept in its thread, and the printed keepsake (`emulateMedia({ media: 'print' })`) carries it after the reading. WebKit is skipped in this file, as plan 2b's header says. The test passes the first time it runs, since Tasks 1 to 6 built what it checks.

**Files:**
- Test: `apps/web/e2e/own-key.spec.ts`

**Interfaces:**
- Consumes: Tasks 1 to 6; the stand-ins of `e2e/own-key.spec.ts`.
- Produces: One more test in `e2e/own-key.spec.ts`.

- [ ] **Step 1: Write the tests**

`apps/web/e2e/own-key.spec.ts` (apply this change):

```diff
diff --git a/apps/web/e2e/own-key.spec.ts b/apps/web/e2e/own-key.spec.ts
index 77f205e..cf64930 100644
--- a/apps/web/e2e/own-key.spec.ts
+++ b/apps/web/e2e/own-key.spec.ts
@@ -189,3 +189,34 @@ test('the own-key section, opened with a key and its models, passes axe', async
   const results = await new AxeBuilder({ page }).include('.path').analyze();
   expect(results.violations).toEqual([]);
 });
+
+test('asks a kept reading a follow-up with its key, and prints the answer in the keepsake', async ({ page }) => {
+  // #given a stand-in Anthropic: the reading first, then an answer to the question
+  const answer = 'Begin now: you inform, then act ⟦hd:type:manifestor⟧.';
+  const answering = [
+    event('content_block_delta', {
+      type: 'content_block_delta',
+      index: 0,
+      delta: { type: 'text_delta', text: answer },
+    }),
+    event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } }),
+    event('message_stop', { type: 'message_stop' }),
+  ].join('');
+  let replies = 0;
+  await standInAnthropic(page, (route) => {
+    replies += 1;
+    return route.fulfill(sse(replies === 1 ? ANTHROPIC_STREAM : answering));
+  });
+  await openTheMenu(page);
+  await pasteAnthropicKey(page);
+  await page.getByRole('button', { name: 'Write my reading' }).click();
+  await expect(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
+  // #when the visitor turns to Your questions and asks one
+  await page.getByRole('button', { name: 'Your questions', exact: true }).click();
+  await page.getByRole('textbox', { name: 'Ask about this reading' }).fill('Should I begin now?');
+  await page.getByRole('button', { name: 'Ask', exact: true }).click();
+  // #then the answer is kept in the thread, and prints in the keepsake after the reading
+  await expect(page.getByText(/^You asked, /)).toBeVisible();
+  await page.emulateMedia({ media: 'print' });
+  await expect(page.locator('.keepsake')).toContainText('Should I begin now?');
+});
```

- [ ] **Step 2: Run them to see them pass**

Run: `cd apps/web && pnpm build && pnpm exec playwright test e2e/own-key.spec.ts`
Expected: 14 passed and 7 skipped (WebKit)

- [ ] **Step 3: Format, check and commit**

```bash
for f in apps/web/e2e/own-key.spec.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/e2e/own-key.spec.ts
git commit -m "test(web): a follow-up end to end, kept and printed" -m "Spec 8.2: on the built site, a reading written with an Anthropic key is asked a question on its last page, the answer comes back through the stand-in and is kept in its thread, and the printed keepsake carries it after the reading." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 8: The own-key checklist

Spec §8.2: "Before Part 2 ships, the maintainer makes one real reading with each preset from a checklist." The checklist carries every hosted preset's steps (the data note, the key page, the models, a reading, a follow-up, Stop, a wrong key), what each provider needs checked besides (plan 2a's hand-off list: Anthropic's zero-retention organizations and the Claude 5.6 models; OpenRouter's sign-in; Gemini's key rules; Mistral's thinking parts; Groq's Whisper models and output length; xAI's wildcard preflight; Chrome's leave for a local server, Safari for one; LM Studio's CORS headers and context length), and a results table. Task 11 is the maintainer's run.

**Files:**
- Create: `docs/superpowers/checklists/2026-12-23-readings-own-key.md`

**Interfaces:**
- Consumes: Nothing.
- Produces: `docs/superpowers/checklists/2026-12-23-readings-own-key.md`.

- [ ] **Step 1: Make the changes**

`docs/superpowers/checklists/2026-12-23-readings-own-key.md`:

```markdown
# Own-key readings: one real reading with each preset

Spec `docs/superpowers/specs/2026-12-21-yuhd-readings-3b-design.md` §8.2: "Before Part 2 ships, the maintainer makes one real reading with each preset from a checklist." This is that checklist. Run it on the built site (`wrangler dev --port 4420` in `apps/web`, then `http://localhost:4420/reading`), or on a preview deploy, with your own keys. Each reading costs what its provider charges; the cheapest model a provider lists is enough to check the path.

Record the date, the browser and the result of each row in the table at the end, then commit this file. A row that fails is fixed, or its preset is taken out of `apps/web/src/lib/reading/own-key/presets.ts` (and so out of the site's policy) before Part 2 ships.

## For every hosted preset

1. Choose the provider. The data note names it: "Your browser sends the prompt straight to <provider>. yuhd's server never sees your key or your chart."
2. Follow "Make one at <host>" and check it opens the provider's key page.
3. Paste a key. Its models are listed, the recommended ones first; choose one.
4. Write my reading. The book fills as the words arrive, marks lighting as their tags complete, and the tally counts them.
5. Let it finish: it is kept, opened, and its line says what wrote it.
6. On its last page, "Your questions", ask one question. The answer comes back with its marks and stays in the thread.
7. Write another reading and press Stop partway: "Stopped early, partway through …"; Keep it, and its line says so.
8. Paste a wrong key: the problem says the key wasn't accepted, in plain words.

## Provider by provider

| Preset | Also check |
|---|---|
| Anthropic | The recommended Opus 5.5 and Sonnet 5.5 are listed first, each with its line. A key whose organization is under zero data retention or HIPAA gets "won't take a call from a browser for this key's organization". The newer Claude 5.6 models are listed too but weren't in the prompt's evals: note how one reads. |
| OpenAI | Embedding, speech and image models are left out of the list. |
| OpenRouter | Connect OpenRouter: the sign-in opens with a $5 spending cap pre-filled and the key named "yuhd.com readings"; back on the page the key is held, the menu's choices are as you left them, and the address has no code in it. Pasting a key works too. |
| DeepSeek | A reasoning model's thinking stays out of the reading. |
| Gemini | Gemini's key rules (unrestricted standard keys refused since 2026-05-28): note what an AI Studio key needs. Model IDs listed under `models/` still write. |
| Mistral | A reasoning model's thinking parts stay out of the reading; OCR and embedding models are left out of the list. |
| Groq | Whisper models are left out of the list. A provider's low default output length doesn't cut a reading short (we send no output cap). |
| xAI | `api.grok.com` answers from the browser; its preflight allows headers with `*`, which browsers don't enforce yet: note any warning in the console. |

## The servers on this computer

| Preset | Check |
|---|---|
| Ollama | Start it with `OLLAMA_ORIGINS=https://yuhd.com` (or the preview's origin) and `OLLAMA_CONTEXT_LENGTH=16384`. In Chrome, choosing Ollama asks the browser's leave to reach this computer only when you ask for its models, never on load. Write a reading and a follow-up. In Safari, the page says Safari can't reach it. |
| LM Studio | Turn on Enable CORS in its server settings, load the model with a context length of 16384 or more, start its server. Note the CORS headers it sends (Chrome's network panel). Write a reading. |

## Results

| Preset | Date | Browser | Model | Reading | Follow-up | Stop | Wrong key | Notes |
|---|---|---|---|---|---|---|---|---|
| Anthropic | | | | | | | | |
| OpenAI | | | | | | | | |
| OpenRouter | | | | | | | | |
| DeepSeek | | | | | | | | |
| Gemini | | | | | | | | |
| Mistral | | | | | | | | |
| Groq | | | | | | | | |
| xAI | | | | | | | | |
| Ollama | | | | | | | | |
| LM Studio | | | | | | | | |
```

- [ ] **Step 2: Check them**

Read it against spec §8.2 and plan 2a's hand-off list (in its ledger): every preset is a row, and every item on the list is a check.

- [ ] **Step 3: Format, check and commit**

```bash
pnpm lint
pnpm --filter @yuhd/web check
git add docs/superpowers/checklists/2026-12-23-readings-own-key.md
git commit -m "docs: the own-key checklist, one real reading with each preset" -m "Spec 8.2: before Part 2 ships, the maintainer makes one real reading with each preset from a checklist. Every hosted preset's steps, what each provider and local server needs checked besides, and a results table to fill in." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 9: README, PRODUCT.md and the overview

The README says what the own-key path does and where the data goes ("your browser sends the prompt straight to the provider you chose; yuhd's server never sees your key or your chart"); PRODUCT.md names follow-ups and stopped early among its terms (its constraints already state the presets in the policy); the overview's own-key path lists Anthropic among the presets, the second check of the providers (2026-12-22), Safari and the local servers, and what Part 2 built, pointing to the checklist rather than claiming its results.

**Files:**
- Modify: `PRODUCT.md`
- Modify: `README.md`
- Modify: `docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md`

**Interfaces:**
- Consumes: Nothing.
- Produces: The three documents updated.

- [ ] **Step 1: Make the changes**

`PRODUCT.md` (apply this change):

```diff
diff --git a/PRODUCT.md b/PRODUCT.md
index bc30c41..bdfcddf 100644
--- a/PRODUCT.md
+++ b/PRODUCT.md
@@ -59,7 +59,7 @@ Success means:
 - English only in v1, in American spelling. Translations come later.
 - Page views are counted with Umami, without cookies; nothing else tracks.
 
-**Terminology:** _chart envelope_ (the versioned chart JSON), _conventions_, _sensitivity window_, _ticks_ (reading menu choices, at most 3), _voice_ (gentle, straight talk, poetic), _the three paths_ (copy, your own key, free reading), _citation tags_ such as `⟦hd:gate:34.2⟧`, _paste-back_, _keepsake_, _profile_.
+**Terminology:** _chart envelope_ (the versioned chart JSON), _conventions_, _sensitivity window_, _ticks_ (reading menu choices, at most 3), _voice_ (gentle, straight talk, poetic), _the three paths_ (copy, your own key, free reading), _follow-ups_ (a reading's questions and answers, on its last page "Your questions"), _stopped early_ (a reading kept before its end), _citation tags_ such as `⟦hd:gate:34.2⟧`, _paste-back_, _keepsake_, _profile_.
 
 **Undecided:** which "yu" glyph is the mark (ゆ, 宇 or 結; phase 2); Vimshottari year length and repository layout (phase 1); free-path effort level and output length (phase 4).
```

`README.md` (apply this change):

```diff
diff --git a/README.md b/README.md
index 26c2489..6c12433 100644
--- a/README.md
+++ b/README.md
@@ -6,10 +6,10 @@ Your birth moment, read through three traditions at once: Jyotish, Human Design
 
 - **Your sky** ([yuhd.com](https://yuhd.com)): enter a birth date, time and place, confirm how the time zone is read, and the three charts are worked out on your device.
 - **Your charts** (`/chart`): the Human Design bodygraph, the Jyotish chart (D1, D9 and D10, South or North Indian) and the four pillars, with how far the birth time could be off before each fact changes, and the conventions each is computed with.
-- **A reading** (`/reading`): choose up to three questions, ask one of your own and pick a voice. yuhd writes the prompt; you take it to ChatGPT, Claude or Gemini, or download it with the charts' images, and paste the reading back. Every citation in it is checked against your chart on your device, and the reading is kept as a book you can print as a keepsake.
+- **A reading** (`/reading`): choose up to three questions, ask one of your own and pick a voice. yuhd writes the prompt; you take it to ChatGPT, Claude or Gemini, or download it with the charts' images, and paste the reading back. Or write it with your own key: Anthropic, OpenAI, OpenRouter (signed in with no key to copy), DeepSeek, Gemini, Mistral, Groq or xAI, or Ollama or LM Studio on your computer; the reading streams into the book as it is written, and its last page takes your follow-up questions. Every citation in it is checked against your chart on your device, and the reading is kept as a book you can print as a keepsake.
 - **Profiles** (`/profiles`): kept in this browser only, exported and imported as `.yuhd` files, or forgotten all at once.
 
-Your charts, profiles and readings stay on your device. The site counts page views, without cookies, and nothing else.
+Your charts, profiles and readings stay on your device. With your own key, your browser sends the prompt straight to the provider you chose; yuhd's server never sees your key or your chart. The site counts page views, without cookies, and nothing else.
 
 ## Working on it
```

`docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md` (apply this change):

```diff
diff --git a/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md b/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md
index 7976983..924dc10 100644
--- a/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md
+++ b/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md
@@ -176,11 +176,12 @@ The result is shown in plain words, for example: "your HD type holds if your bir
 2. **Your own key.**
    - **Data note:** the browser talks straight to the provider; our server never sees the key or the chart.
    - **Two adapters:** Anthropic Messages, and an OpenAI-compatible adapter.
-   - **Presets:** OpenAI, OpenRouter, DeepSeek, Gemini, Mistral, Groq, xAI, plus local Ollama and LM Studio. All 8 hosted providers' preflight responses allowed browser calls when checked on 2026-12-17.
+   - **Presets:** Anthropic, OpenAI, OpenRouter, DeepSeek, Gemini, Mistral, Groq, xAI, plus local Ollama and LM Studio. All 8 hosted providers allowed browser calls when checked on 2026-12-17, and again on 2026-12-22 (Anthropic only with its opt-in header; xAI's documents now use `api.grok.com`). Safari can't reach a local server from the site.
    - **"Connect OpenRouter"** uses OAuth PKCE (no key copying) with a pre-filled spending cap.
    - **Models** are listed from the provider. A curated "recommended" list lives in a repo file.
    - **Keys** are held in memory by default. "Remember on this device" is opt-in, with a warning.
-   - **Follow-ups** are unlimited.
+   - **Follow-ups** are unlimited, on the reading's last page, "Your questions".
+   - **Built** in phase 3b Part 2 (plans 2a to 2c, 2026-12-23): the reading streams into the book with Stop, a reading stopped early can be kept and is marked so, and each provider is checked with one real reading before it ships (`docs/superpowers/checklists/2026-12-23-readings-own-key.md`).
 3. **Free reading.**
    - **Data note:** the chart passes through our Worker to Anthropic and is not stored. The Worker keeps a hashed email and a date.
    - **Release schedule:** 3 readings a day, released one each at 00:00, 08:00 and 16:00 UTC. Up to 3 follow-ups each. One free reading per email per 30 days. Disposable email domains are blocked.
```

- [ ] **Step 2: Check them**

Read the three changes against what Tasks 1 to 7 and plans 2a and 2b built: no claim the site doesn't keep (the checklist's results aren't claimed).

- [ ] **Step 3: Format, check and commit**

```bash
pnpm lint
pnpm --filter @yuhd/web check
git add PRODUCT.md README.md docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md
git commit -m "docs: your own key and follow-ups, in the README, PRODUCT.md and the overview" -m "The README says what the own-key path does and where the data goes; PRODUCT.md names follow-ups and stopped early; the overview's own-key path lists Anthropic among the presets, the second check of the providers, and what Part 2 built." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 10: The design finish review, the motion review and DESIGN.md (controller task)

Spec §8, step 8: the built path reviewed before it ships. As plan 1d's Task 14 did for Part 1: captures of the own-key path's states, the `impeccable-finish-reviewer` against the approved comps (`docs/design/3b-own-key/`) and the direction contract, the `impeccable-motion-reviewer` on the motion (comps decision 8: the writing point, the marks lighting, the pages to come; and the reduced-motion path), then `DESIGN.md` recorded from what shipped by the `impeccable-documenter`, with the Impeccable sidecar refreshed. Not one unit for an implementer: the controller runs the reviews and dispatches each material fix. The code part is the capture spec: seven states (a provider chosen with its data note, a refused key, the models with Remember's warning, a reading being written, stopped early, Your questions with an answer, and the keepsake under print) at a desktop's and a phone's width, skipped unless `CAPTURE=1`. A stand-in Anthropic inside the page (an init script, so no request leaves the browser) holds the first reply open, which `page.route` can't. They were run once while this plan was written: 28 captures, each showing its state.

**Files:**
- Test: `apps/web/e2e/capture.spec.ts`

**Interfaces:**
- Consumes: The seed profile and kept reading (`e2e/helpers.ts`, `lighthouse/seed-device.ts`); Tasks 1 to 7.
- Produces: Captures under `.impeccable/review/own-key/` (git-excluded, never committed); `DESIGN.md` updated; the sidecar in `.impeccable/` refreshed.

- [ ] **Step 1: Write the tests**

`apps/web/e2e/capture.spec.ts` (apply this change):

```diff
diff --git a/apps/web/e2e/capture.spec.ts b/apps/web/e2e/capture.spec.ts
index 9371d64..1c95806 100644
--- a/apps/web/e2e/capture.spec.ts
+++ b/apps/web/e2e/capture.spec.ts
@@ -91,3 +91,105 @@ test('finish-review captures of the reading page: menu, a kept reading with a no
     await page.screenshot({ path: file('chart-nav-390.png'), clip: { x: 0, y: 0, width: 390, height: 160 } });
   }
 });
+
+const QUESTION = 'Should I wait for the right moment to start, or begin now?';
+const ANSWER =
+  'Begin. You were built to start things rather than wait to be asked ⟦hd:type:manifestor⟧, and what you truly want shows up in what you hear yourself say ⟦hd:authority:ego-manifested⟧: say the plan out loud first, then start.';
+
+/**
+ * A stand-in Anthropic inside the page, for the own-key captures: its models; a refused key; the first reply held open
+ * after its words, as a reading still being written is; then whole replies. It runs as an init script, so it holds only
+ * what it is given, and no request leaves the browser.
+ */
+function standInAnthropic({ reading, answer }: { reading: string; answer: string }): void {
+  const real = globalThis.fetch.bind(globalThis);
+  const event = (name: string, data: unknown): string => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
+  const words = (text: string): string =>
+    event('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } });
+  const ended =
+    event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } }) +
+    event('message_stop', { type: 'message_stop' });
+  let replies = 0;
+  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
+    const url = input instanceof Request ? input.url : String(input);
+    if (!url.startsWith('https://api.anthropic.com/')) return real(input, init);
+    const request = new Request(input, init);
+    if (request.headers.get('x-api-key') !== 'sk-ant-api03-capture') {
+      return Response.json(
+        { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
+        { status: 401 },
+      );
+    }
+    if (url.includes('/v1/models')) {
+      return Response.json({
+        data: [
+          { type: 'model', id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5', max_tokens: 128000 },
+          { type: 'model', id: 'claude-sonnet-5-5', display_name: 'Claude Sonnet 5.5', max_tokens: 128000 },
+          { type: 'model', id: 'claude-haiku-5-5', display_name: 'Claude Haiku 5.5', max_tokens: 64000 },
+        ],
+      });
+    }
+    replies += 1;
+    const held = replies === 1;
+    const encoder = new TextEncoder();
+    const body = new ReadableStream<Uint8Array>({
+      start(controller) {
+        controller.enqueue(encoder.encode(words(held ? reading : answer)));
+        if (!held) {
+          controller.enqueue(encoder.encode(ended));
+          controller.close();
+        }
+        request.signal.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')));
+      },
+    });
+    return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
+  };
+}
+
+/** The own-key path's states for its finish review (spec 3b §7, comps docs/design/3b-own-key/), desktop and phone. */
+test('finish-review captures of the own-key path: provider, problem, models, writing, stopped early, questions, keepsake', async ({
+  page,
+}, info) => {
+  test.skip(!process.env['CAPTURE'], 'set CAPTURE=1 to write the finish-review captures');
+  test.skip(!['desktop-chromium', 'phone-chromium'].includes(info.project.name), 'one desktop and one phone');
+  const folder = new URL('own-key/', REVIEW);
+  mkdirSync(fileURLToPath(folder), { recursive: true });
+  const name = info.project.name === 'desktop-chromium' ? 'desktop' : 'mobile';
+  const shoot = async (state: string): Promise<void> => {
+    await page.screenshot({ path: fileURLToPath(new URL(`${name}-${state}.png`, folder)), fullPage: true });
+    await page.screenshot({ path: fileURLToPath(new URL(`${name}-${state}-first-viewport.png`, folder)) });
+  };
+  // The seeded reading, written partway: its first half, cut at a paragraph's end.
+  const seeded = String(keptSeed()['text']);
+  const partway = seeded.slice(0, seeded.indexOf('\n\n', Math.floor(seeded.length / 2)));
+  await page.addInitScript(standInAnthropic, { reading: partway, answer: ANSWER });
+  await seedProfile(page);
+  await page.goto(`/reading?still#${SEED_ID}`);
+  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled({ timeout: 60_000 });
+  await page.getByRole('button', { name: 'Anthropic', exact: true }).click();
+  await shoot('provider');
+  const key = page.getByLabel('Your Anthropic key');
+  await key.fill('sk-ant-api03-wrong');
+  await expect(page.getByText(/^Anthropic didn’t accept this key\./)).toBeVisible();
+  await shoot('problem');
+  await key.fill('sk-ant-api03-capture');
+  await page.getByRole('button', { name: /^Model: Claude Opus 5\.5/ }).click();
+  await page.getByRole('checkbox', { name: 'Remember on this device' }).click();
+  await expect(page.getByRole('group', { name: 'Models this key can use' })).toBeVisible();
+  await shoot('models');
+  await page.getByRole('button', { name: 'Write my reading' }).click();
+  await expect(page.getByText(/\d+ words · \d+ marks/)).toBeVisible();
+  await shoot('writing');
+  await page.getByRole('button', { name: 'Stop' }).click();
+  await expect(page.getByText(/^Stopped early/)).toBeVisible();
+  await shoot('stopped-early');
+  await page.getByRole('button', { name: 'Keep it' }).click();
+  await expect(page.getByRole('heading', { level: 1, name: 'The Deer Who Builds a House' })).toBeVisible();
+  await page.getByRole('button', { name: 'Your questions', exact: true }).click();
+  await page.getByRole('textbox', { name: 'Ask about this reading' }).fill(QUESTION);
+  await page.getByRole('button', { name: 'Ask', exact: true }).click();
+  await expect(page.getByText(/^You asked, /)).toBeVisible();
+  await shoot('your-questions');
+  await page.emulateMedia({ media: 'print' });
+  await shoot('keepsake');
+});
```

- [ ] **Step 2: Run them to see them pass**

Run: `cd apps/web && pnpm build && CAPTURE=1 pnpm exec playwright test e2e/capture.spec.ts -g "own-key" --project desktop-chromium --project phone-chromium`
Expected: 2 passed; `.impeccable/review/own-key/` holds `desktop-` and `mobile-` captures of `provider`, `problem`, `models`, `writing`, `stopped-early`, `your-questions` and `keepsake`, each full page and first viewport (28 files). Open each and check it shows its state (2 runs)

- [ ] **Step 3: Format, check and commit**

```bash
for f in apps/web/e2e/capture.spec.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/e2e/capture.spec.ts
git commit -m "test(web): captures for the own-key path's finish review" -m "The Impeccable finish review needs the own-key path's states at a desktop's and a phone's width: a provider chosen with its data note, a refused key, the models with Remember's warning, a reading being written, stopped early, Your questions with an answer, and the keepsake. A stand-in Anthropic inside the page holds the first reply open, so the writing state can be seen; no request leaves the browser. Skipped in normal runs." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 4: Dispatch the finish reviewer**

First run the text-binding check from Global Constraints:

Run: `grep -rn '{@html\|innerHTML\|outerHTML\|insertAdjacentHTML' apps/web/src --include='*.svelte' --include='*.ts' --exclude='*.test.ts'`
Expected: no output (as when this plan was written). Anything it prints is a material fix before the review.

Then dispatch the `impeccable-finish-reviewer` agent with this packet:

- The request: "Finish review of the own-key path on /reading, yuhd phase 3b, Part 2 (spec `docs/superpowers/specs/2026-12-21-yuhd-readings-3b-design.md` §7; plans 2a, 2b and 2c in `docs/superpowers/plans/`)."
- The confirmed user answers: the eleven approved decisions in `docs/design/3b-own-key/README.md`, quoted in full, and its "Notes for plan 2b".
- Artifact paths: `apps/web/src/components/reading/OwnKey.svelte`, `Menu.svelte`, `WritingBook.svelte`, `FollowUps.svelte`, `ReadingBook.svelte`, `Contents.svelte`, `Prose.svelte`, `Keepsake.svelte` and `ReadingPage.svelte`, and `apps/web/src/styles/global.css`.
- Screenshots: the fourteen full-page captures in `.impeccable/review/own-key/` (required), with the fourteen `-first-viewport.png` captures as named extras.
- The direction contract: `apps/web/.impeccable/surfaces/src-pages-reading-astro.md`.
- `PRODUCT.md`, `DESIGN.md`, and `.claude/skills/impeccable/reference/craft-floor.md`.
- The approved comp: `docs/design/3b-own-key/own-key.html` (with `own-key.css` and `own-key.js`; it reads the reading page's comp from `../3b-reading/`). This is a code-led build from an approved HTML comp: say so, and that no image generation is available.
- Hook findings: the Impeccable hook output from this build if it ran; otherwise one line saying no detector ran.
- What changed from the comp on purpose, each with its reason: the line under Ask names the model by its ID ("claude-opus-5-5"), as the reading's colophon does, because a reading keeps only the ID and naming it would cost a request to the provider's models list each visit (this plan's ruling 3); Ask says why it waits while the reading's chart is rebuilt, or that it can't be asked about on a device that couldn't rebuild it (Tasks 2 and 4; the comps draw no such state); the model list is a group of buttons where the comp draws a listbox (plan 2b: buttons need no keyboard handling of their own); the writing capture holds a stand-in reply open, so its tally stands still. And one question plan 2b left for this review: while a reading is written, the contents' "A new reading" and earlier readings seem to do nothing, and an earlier one opens under the writing (plan 2b's deferred minor 6). Ask for a ruling on it, and on the model's ID.

- [ ] **Step 5: Apply the material fixes**

Read the disposition line. `ship`: go to Step 6. `recapture`: fix the captures (Step 1) and dispatch again. `fix` or `rebuild`: turn `material_fixes` into one fix per component, most material first; each is test first (a browser test that fails on the finding, then passes), then `pnpm lint`, `pnpm --filter @yuhd/web check`, and a commit whose body names the review finding. Then rerun `pnpm --filter @yuhd/web e2e` and `pnpm --filter @yuhd/web lighthouse`, recapture (Step 2) and dispatch the reviewer again with the new captures. After three rounds without `ship`, stop and bring the maintainer the reviewer's last report and what each round changed.

- [ ] **Step 6: Review the motion**

Record short videos against `pnpm exec wrangler dev --port 4420 --ip 127.0.0.1` from `apps/web` into `.impeccable/review/own-key/motion/`, with Playwright's `recordVideo` from a throwaway script kept outside the repository (one under `apps/web/e2e/` breaks lint and the e2e suite, as plan 2b found). The script installs the capture spec's `standInAnthropic` init script, changed only to enqueue its words a few at a time every 60 ms, so the reading arrives as a real one does. Record: a reading being written (the words arriving, the writing point breathing at their end, each mark lighting as its tag completes, the contents' pages to come lighting as they begin, the sub line's breathing point); Stop, and the stopped foot appearing; a turn to "Your questions" and an answer arriving; and the same reading written with `?still` and with `prefers-reduced-motion: reduce` emulated (the comps' note: the writing point and the breathing sub point stop). Dispatch the `impeccable-motion-reviewer` agent with them, the direction contract, comps decision 8 and the README's reduced-motion note quoted, and the still captures. Apply its material fixes as in Step 5.

- [ ] **Step 7: Record DESIGN.md from what shipped, and refresh the sidecar**

Dispatch the `impeccable-documenter` agent: record in `DESIGN.md` the own-key path's components and rules as built, after Steps 5 and 6: the menu's foot with its two paths and the Ember rule between them; the own-key section (the providers and the servers on this computer, the data note, the key with its link, Remember on this device and its warning, the model list with its recommended models and their lines, Connect OpenRouter); the book as it is written (the writing point, the tally, Stop, the pages to come, the phone's foot); stopped early, cut short and the problems' lines; "Your questions" (the thread, the box, Ask, the line saying what it asks with, the waiting lines); and the keepsake's questions page. Keep `DESIGN.md`'s existing voice and sections; where a value it would write differs from the built CSS, it writes the built value. It refreshes the Impeccable design sidecar as `document` does; the sidecar lives in `.impeccable/` and is not committed.

```bash
git add DESIGN.md
git commit -m "docs: DESIGN.md records the own-key path as it shipped" -m "The finish and motion reviews passed; the menu's second path, the own-key section, the book as it is written, stopped early and the problems, Your questions and the keepsake's questions page are now part of the design system, as built." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 8: The maintainer's approval**

Bring the maintainer the finish reviewer's last report, the motion reviewer's, what each fix changed, and the `DESIGN.md` diff, with the captures' paths. Part 2 ships only on their approval (the plan's finish).

---

### Task 11: Finish plan 2c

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
git diff e94bee8 -- apps/web/package.json
```

Expected: lint and check clean. Every test passes: web 2,188 and the speed test, engine 1,471 with 2 skipped, and e2e 230 passed and 55 skipped by project, as when this plan was written, plus the tests Task 10's fixes added. The three greps print nothing, and `package.json` is unchanged.

- [ ] **Step 2: Hold the Lighthouse budgets**

Run: `pnpm --filter @yuhd/web lighthouse`
Expected: every route within its budgets, as CI checks them (port 4419). The own-key path is in `/reading`'s bundle now. A budget it breaks is a fix in this task: make the path lighter, or lazy-load it. Don't raise a budget without the maintainer's word.

- [ ] **Step 3: The maintainer's checklist run**

Bring the maintainer `docs/superpowers/checklists/2026-12-23-readings-own-key.md` (Task 8). They run it with their own keys, on the built site or a preview deploy, and fill in its results table. Its readings cost real money, so nobody else runs it without the maintainer's OK at that moment. A row that fails is fixed test-first in this plan, or its preset is taken out of `presets.ts` (and so out of the site's policy) before Part 2 ships. Then commit the results:

```bash
git add docs/superpowers/checklists/2026-12-23-readings-own-key.md
git commit -m "docs: the own-key checklist, run" -m "Spec 8.2: one real reading with each preset, run by the maintainer before Part 2 ships; the results table says what each provider and local server did." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 4: Hand off**

Record in the ledger every ruling made and every deferred minor. Plans 2a and 2b kept their workspaces for this plan; once its final review passes, nothing in them is left to hand on, and they can go with this plan's own.

## After the final review: Part 2 ships

Plan 2c is done when its final review passes and its fixes are in. Then, and only with the maintainer's OK at that moment:

1. Push `main`, carrying plans 2b and 2c: `git push origin main`.
2. Watch CI's `site` run to its end (`gh run watch`): lint, the tests, the build, the e2e suite, Lighthouse, the deploy and its smoke test. A red run is fixed before anything else.
3. Check the live site: `/reading` shows the menu's two paths, a provider's data note, and the policy's `connect-src` naming the presets (`curl -sI https://yuhd.com/reading | grep -i content-security-policy`).

Part 2 is live then (spec §1: each part goes live when it is done).
