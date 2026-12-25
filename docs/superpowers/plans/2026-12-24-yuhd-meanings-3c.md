# yuhd phase 3c: meanings — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every placement a chart shows gets a plain-language meaning, written in this session and read by the maintainer, shown on the chart page and in a reading's notes.

**Architecture:** A pure `meaningKeys(id)` gives the keys a meaning may be found under, exact first, then general (spec §3). Approved families are JSON files under `src/content/meanings/`, each its own chunk, loaded once the page has drawn into a store that `meaningFor` reads, made reactive with Svelte's `createSubscriber` so a plain `.ts` module serves components and node tests alike; drafts live in `drafts/`, which the loader's pattern never reaches. A family table (`meaning-families.ts`) names every family's keys and plain labels from the engine's vocabulary; a content test holds every file to it and to the writing rules; a review-page builder turns a family into a page the maintainer comments on.

**Tech Stack:** Astro + Svelte 5.61 (`createSubscriber` from `svelte/reactivity`), Vite `import.meta.glob`, Vitest (node and browser projects), Playwright e2e, Biome; claude.ai artifacts (the claude-artifacts MCP) for review pages.

**Spec:** `docs/superpowers/specs/2026-12-24-yuhd-meanings-3c-design.md`

## Global Constraints

- 537 meanings in 24 families (spec §2): Human Design 151, Jyotish 267, BaZi 119.
- Written by Claude in the working session: no API calls, no script that asks a model (spec §1).
- Every meaning is read by the maintainer before it ships; a family ships only once approved (spec §7).
- 40 to 70 words each (tests allow 35 to 80); about the placement, never "you", "your", "yours" or "yourself" (spec §4).
- Attributed: a Human Design text names "Human Design", a Jyotish text "Jyotish", a BaZi text "BaZi"; never stated as fact; never says a planet physically acts on anyone (spec §4).
- Both sides: the gift and the caution (spec §4).
- No predictions; none of: lifespan or death timing, health or medical claims, pregnancy or fertility, investment advice (spec §4).
- Our own words; nothing adapted from Jovian Archive, the Rave I'Ching or any copyrighted text; a gate's meaning from its I Ching hexagram's old public-domain sense; channels named by their gates (spec §4).
- Licensed CC BY-SA 4.0: a `LICENSE` beside the meanings, a README line, the footer says so (spec §4).
- Drafts in `apps/web/src/content/meanings/drafts/`, never loaded; approving moves the file to `apps/web/src/content/meanings/` (spec §5).
- Meanings load after the page has drawn; the chart's first load and Lighthouse budgets don't change; an empty slot is never a placeholder sentence (spec §5, 3a spec §4.5).
- Commit messages have no backticks, double quotes or dollar signs, and end with "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>".

## Review Focus

1. **Meanings that can't load** (offline, a chunk refused): the page works as before, slots empty, one warning, no error thrown into the page. (Test: Task 2, `loadMeanings` with a failing loader.)
2. **A page rendered on the server** (a Saints & Sages page): `meaningFor` there gives null and starts no loading; the notes fill once the page runs in a browser. (Test: Task 2, node project.)
3. **A draft by mistake in the site:** a file in `drafts/` is never among the loader's files. (Test: Task 2, the loader's own file list, with a draft present.)
4. **A misspelled key** (`hd:type:manifesting_generator`): the content test fails, naming the file and key, rather than a slot silently staying empty. (Test: Task 3.)
5. **An exact meaning and a general one for the same ID:** the exact one wins. (Test: Task 1.)

## Rulings made while writing this plan

1. Clash keys pair pillars, not branches: the chart's clash IDs are `bz:clash:<pillar>-<pillar>` (`bz:clash:day-hour`), so the six clash meanings are year-month, year-day, year-hour, month-day, month-hour and day-hour. Spec §2's count stands; Task 1 corrects its wording.
2. Two more fallbacks the engine's IDs need (spec §3 gains them in Task 1): `hd:gate:<gate>.<line>` steps back to `hd:gate:<gate>`, and a nakshatra ID without its pada (`jy:mars:nakshatra:mula`) to `jy:nakshatra:<n>`.
3. The loader starts itself: the first `meaningFor` call in a browser schedules the load for after the page's `load` event, so no page needs a new call; on the server it does nothing.
4. The store is a plain map in a plain `meanings.ts`, made reactive with `createSubscriber`: `meaningFor` subscribes the component reading it, and `loadMeanings` tells every subscriber once families arrive. No runes, so the node test project (which has no Svelte plugin) can test it, and FactRow, NowStrip and FactNote keep their import.
5. The engine exports its vocabulary and the 36 channels from `@yuhd/engine/ids`, so the family table spells every key from the same lists the chart's IDs come from.
6. Each content task ends at the maintainer's approval; a push after an approval waits for the maintainer's word, as every push does.

## Files

- Create `apps/web/src/lib/chart/meaning-keys.ts`, `meaning-keys.test.ts`: `MeaningFile`, `meaningKeys`, `meaningLookup`.
- Rewrite `apps/web/src/lib/chart/meanings.ts` and `meanings.test.ts` (node), plus a browser test in `FactsList.browser.test.ts`: the store, `meaningFor`, `loadMeanings`, `MEANING_FILES` (the old eager loader goes; its lookup test moves to `meaning-keys.test.ts`).
- Modify `packages/engine/src/ids/index.ts` (+ a test): export the vocabulary and `HD_CHANNELS`.
- Create `apps/web/src/lib/chart/meaning-families.ts`, `meaning-families.test.ts`, `meanings-content.test.ts`.
- Create `apps/web/src/lib/chart/meaning-review.ts`, `meaning-review.test.ts`, `apps/web/scripts/meanings-review.ts`; `package.json` script `meanings:review`.
- Create `apps/web/src/content/meanings/LICENSE`, `apps/web/src/content/meanings/drafts/.gitkeep`.
- Modify `SiteFooter.astro`, `e2e/home.spec.ts`, `README.md`, `PRODUCT.md`, the overview spec §4.6, the 3c spec §2 and §3.
- Content: `apps/web/src/content/meanings/drafts/<family>.json`, moved to `apps/web/src/content/meanings/<family>.json` on approval.

---

### Task 1: The keys a meaning is found under

**Files:**
- Create: `apps/web/src/lib/chart/meaning-keys.ts`
- Create: `apps/web/src/lib/chart/meaning-keys.test.ts`
- Modify: `docs/superpowers/specs/2026-12-24-yuhd-meanings-3c-design.md` (§2 clash row, §3 two rows)

**Interfaces:**
- Produces: `type MeaningFile = { family: string; meanings: Record<string, string> }`; `meaningKeys(id: string): string[]` (exact first, then general, no repeats); `meaningLookup(files: Readonly<Record<string, MeaningFile>>): (id: string) => string | null`.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest';
import { meaningKeys, meaningLookup } from './meaning-keys.ts';

describe('meaningKeys (3c spec §3)', () => {
  it.each([
    ['hd:personality:sun:34.2', 'hd:gate:34'],
    ['hd:design:moon:1.6', 'hd:gate:1'],
    ['hd:gate:34.2', 'hd:gate:34'],
    ['hd:cross:rax:13-7-1-2', 'hd:cross:rax'],
    ['jy:lagna:nakshatra:mula:3', 'jy:nakshatra:mula'],
    ['jy:mars:nakshatra:mula:3', 'jy:nakshatra:mula'],
    ['jy:mars:nakshatra:mula', 'jy:nakshatra:mula'],
    ['jy:mars:house:3', 'jy:house:3'],
    ['jy:house:9:lord:mercury', 'jy:house:9'],
    ['jy:venus:dignity:exalted', 'jy:dignity:exalted'],
    ['jy:saturn:retrograde', 'jy:retrograde'],
    ['jy:venus:vargottama', 'jy:vargottama'],
    ['jy:dasha:saturn:venus:moon', 'jy:pratyantar:moon'],
    ['bz:pillar:month:jia-zi', 'bz:pillar:jia-zi'],
    ['bz:luck:jia-zi', 'bz:pillar:jia-zi'],
    ['bz:annual:2027:ding-wei', 'bz:pillar:ding-wei'],
    ['bz:hidden:day:gui', 'bz:stem:gui'],
    ['bz:ten-god:month:zheng-yin', 'bz:ten-god:zheng-yin'],
    ['bz:ten-god:day:hidden:pian-yin', 'bz:ten-god:pian-yin'],
  ])('steps %s back to %s, after the exact ID', (id, general) => {
    expect(meaningKeys(id)).toEqual([id, general]);
  });

  it('gives only the exact key for an ID with no general form, and for a meaning key itself', () => {
    expect([
      meaningKeys('hd:type:manifestor'),
      meaningKeys('jy:dasha:saturn:venus'),
      meaningKeys('bz:pillar:jia-zi'),
      meaningKeys('jy:retrograde'),
      meaningKeys('jy:mars:d9:aries'),
    ]).toEqual([['hd:type:manifestor'], ['jy:dasha:saturn:venus'], ['bz:pillar:jia-zi'], ['jy:retrograde'], ['jy:mars:d9:aries']]);
  });
});

describe('meaningLookup', () => {
  const files = {
    'a.json': { family: 'jy-houses', meanings: { 'jy:house:3': 'The third house.' } },
    'b.json': { family: 'jy-grahas-in-signs', meanings: { 'jy:mars:sign:aries': 'Mars in Aries.' } },
  };

  it('finds a meaning by its exact ID, or by the general one it steps back to, and nothing for an unknown ID', () => {
    const lookup = meaningLookup(files);
    expect([lookup('jy:mars:sign:aries'), lookup('jy:mars:house:3'), lookup('jy:moon:sign:leo')]).toEqual([
      'Mars in Aries.',
      'The third house.',
      null,
    ]);
  });

  it('gives the exact meaning over the general one when both exist (Review Focus 5)', () => {
    const lookup = meaningLookup({ ...files, 'c.json': { family: 'x', meanings: { 'jy:mars:house:3': 'Mars in the third.' } } });
    expect(lookup('jy:mars:house:3')).toBe('Mars in the third.');
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/chart/meaning-keys.test.ts`
Expected: FAIL, "Cannot find module './meaning-keys.ts'".

- [ ] **Step 3: Write `meaning-keys.ts`**

```ts
/** A family of meanings as its file holds it (3c spec §5). */
export type MeaningFile = { family: string; meanings: Record<string, string> };

/**
 * The keys a meaning may be found under for a chart or reading ID, most specific first (3c spec §3): the ID itself,
 * then the general meaning it steps back to, if any.
 */
export function meaningKeys(id: string): string[] {
  const parts = id.split(':');
  const [system, a, b, c, d] = parts;
  const keys = [id];
  const add = (key: string): void => {
    if (!keys.includes(key)) keys.push(key);
  };
  if (system === 'hd') {
    if (a === 'gate' && b?.includes('.')) add(`hd:gate:${b.split('.')[0]}`);
    if ((a === 'personality' || a === 'design') && c) add(`hd:gate:${c.split('.')[0]}`);
    if (a === 'cross' && b && c) add(`hd:cross:${b}`);
  } else if (system === 'jy') {
    if (b === 'nakshatra' && c) add(`jy:nakshatra:${c}`);
    if (a !== 'house' && b === 'house' && c) add(`jy:house:${c}`);
    if (a === 'house' && b && c === 'lord') add(`jy:house:${b}`);
    if (b === 'dignity' && c) add(`jy:dignity:${c}`);
    if (b === 'retrograde' && !c) add('jy:retrograde');
    if (b === 'vargottama' && !c) add('jy:vargottama');
    if (a === 'dasha' && d) add(`jy:pratyantar:${d}`);
  } else if (system === 'bz') {
    if (a === 'pillar' && c) add(`bz:pillar:${c}`);
    if (a === 'luck' && b) add(`bz:pillar:${b}`);
    if (a === 'annual' && c) add(`bz:pillar:${c}`);
    if (a === 'hidden' && c) add(`bz:stem:${c}`);
    if (a === 'ten-god' && c) add(`bz:ten-god:${parts.at(-1)}`);
  }
  return keys;
}

/** A lookup over families' files: the first of an ID's keys that has a meaning. */
export function meaningLookup(files: Readonly<Record<string, MeaningFile>>): (id: string) => string | null {
  const all = new Map<string, string>();
  for (const file of Object.values(files)) for (const [key, text] of Object.entries(file.meanings)) all.set(key, text);
  return (id) => meaningKeys(id).map((key) => all.get(key)).find((text) => text !== undefined) ?? null;
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/chart/meaning-keys.test.ts`
Expected: PASS, 22 tests.

- [ ] **Step 5: Correct the spec's clash row and add the two fallbacks**

In the 3c spec §2 BaZi table, the clash row's key becomes `bz:clash:<pillar>-<pillar>` (the six pairs of year, month, day and hour, as the chart's clash IDs pair them). In §3's table add two rows: `hd:gate:<gate>.<line>` → `hd:gate:<gate>`, and `jy:<graha|lagna>:nakshatra:<n>` (no pada) → `jy:nakshatra:<n>`.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/lib/chart/meaning-keys.ts apps/web/src/lib/chart/meaning-keys.test.ts docs/superpowers/specs/2026-12-24-yuhd-meanings-3c-design.md
git commit -m "feat(web): the keys a meaning is found under, exact then general

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: Meanings load after the page, drafts never

**Files:**
- Rewrite: `apps/web/src/lib/chart/meanings.ts`
- Rewrite: `apps/web/src/lib/chart/meanings.test.ts`
- Create: `apps/web/src/content/meanings/drafts/.gitkeep`
- Modify: `apps/web/src/components/chart/FactsList.browser.test.ts:80-88`

**Interfaces:**
- Consumes: `MeaningFile`, `meaningKeys` (Task 1).
- Produces: `MEANING_FILES: Record<string, () => Promise<MeaningFile>>`; `meaningFor(id: string): string | null` (reactive in components); `loadMeanings(files?: Record<string, () => Promise<MeaningFile>>): Promise<void>`. FactRow, NowStrip and FactNote keep importing `meaningFor` from `../../lib/chart/meanings`.

- [ ] **Step 1: Write the failing node tests**

```ts
// apps/web/src/lib/chart/meanings.test.ts
import { describe, expect, it, vi } from 'vitest';

describe('the meanings the site loads (3c spec §5)', () => {
  it('lists only files directly in the meanings folder, never one in drafts/ below it (Review Focus 3)', async () => {
    // From Task 7 on, real drafts sit in drafts/ while this runs; the pattern must never reach them.
    const { MEANING_FILES } = await import('./meanings.ts');
    expect(Object.keys(MEANING_FILES).filter((path) => !/^\.\.\/\.\.\/content\/meanings\/[^/]+\.json$/.test(path))).toEqual([]);
  });

  it('gives nothing and starts no loading where no browser runs, as on a page rendered on the server (Review Focus 2)', async () => {
    const { meaningFor } = await import('./meanings.ts');
    expect(meaningFor('hd:type:reflector')).toBeNull();
  });

  it('keeps the page working when a family can’t load: one warning, the rest still loaded (Review Focus 1)', async () => {
    const { loadMeanings, meaningFor } = await import('./meanings.ts');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await loadMeanings({
      'gone.json': () => Promise.reject(new Error('offline')),
      'here.json': async () => ({ family: 'hd-types', meanings: { 'hd:type:projector': 'A guide.' } }),
    });
    expect([meaningFor('hd:type:projector'), warn.mock.calls.length]).toEqual(['A guide.', 1]);
    warn.mockRestore();
  });

  it('finds a loaded meaning through the general key its ID steps back to (3c spec §3)', async () => {
    const { loadMeanings, meaningFor } = await import('./meanings.ts');
    await loadMeanings({ 'houses.json': async () => ({ family: 'jy-houses', meanings: { 'jy:house:3': 'The third.' } }) });
    expect(meaningFor('jy:mars:house:3')).toBe('The third.');
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/chart/meanings.test.ts`
Expected: FAIL: the old module has no `MEANING_FILES` or `loadMeanings`.

- [ ] **Step 3: Rewrite `meanings.ts`, and add the drafts folder**

```ts
import { createSubscriber } from 'svelte/reactivity';
import { type MeaningFile, meaningKeys } from './meaning-keys.ts';

/**
 * The approved families, each its own chunk (3c spec §5). Drafts live in drafts/, a folder below, which this pattern
 * never reaches, so a draft can't ship by mistake.
 */
export const MEANING_FILES = import.meta.glob<MeaningFile>('../../content/meanings/*.json', { import: 'default' });

const known = new Map<string, string>();
const arrived = new Set<() => void>();
/** Lets a component that reads meaningFor redraw once families arrive; outside a component it does nothing. */
const subscribe = createSubscriber((update) => {
  arrived.add(update);
  return () => arrived.delete(update);
});
let started = false;

/** Once the page has drawn, so meanings never weigh on its first load. */
function afterLoad(run: () => void): void {
  if (document.readyState === 'complete') setTimeout(run, 0);
  else addEventListener('load', () => setTimeout(run, 0), { once: true });
}

/**
 * The meaning for a chart or reading ID: its exact meaning, or the general one it steps back to (3c spec §3); null until
 * its family has loaded, and always where no browser runs. Its first call in a browser starts the loading.
 */
export function meaningFor(id: string): string | null {
  if (!started && typeof window !== 'undefined') {
    started = true;
    afterLoad(() => void loadMeanings());
  }
  subscribe();
  for (const key of meaningKeys(id)) {
    const text = known.get(key);
    if (text !== undefined) return text;
  }
  return null;
}

/** Loads the approved families; one that can't load leaves its slots empty and says so once, in the console. */
export async function loadMeanings(files: Record<string, () => Promise<MeaningFile>> = MEANING_FILES): Promise<void> {
  const loaded = await Promise.allSettled(Object.values(files).map((load) => load()));
  let failed = 0;
  for (const result of loaded) {
    if (result.status === 'fulfilled') for (const [key, text] of Object.entries(result.value.meanings)) known.set(key, text);
    else failed += 1;
  }
  if (failed > 0) console.warn(`yuhd: ${failed} of the families of meanings could not be loaded; their slots stay empty`);
  for (const update of arrived) update();
}
```

Create the empty `apps/web/src/content/meanings/drafts/.gitkeep`.

- [ ] **Step 4: Run the node tests to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/chart/meanings.test.ts src/lib/chart/meaning-keys.test.ts`
Expected: PASS.

- [ ] **Step 5: Write the browser test: a row's meaning appears once its family arrives**

Replace `FactsList.browser.test.ts`'s `it('leaves every meaning slot empty until phase 3c writes one', …)` with:

```ts
  it('leaves a slot empty until its family arrives, then shows its meaning, with no placeholder before (3c spec §5)', async () => {
    // #given the Human Design facts, no family of meanings yet loaded
    const { container } = await render(FactsList, {
      group: groupOf(EXACT, 'human-design'),
      folds: FOLDS['human-design'],
      lit: none,
    });
    const before = container.querySelectorAll('.meaning').length;
    // #when the types' family arrives
    await loadMeanings({
      'hd-types.json': async () => ({ family: 'hd-types', meanings: { 'hd:type:manifestor': 'A test meaning.' } }),
    });
    // #then the type's row shows it, and only then
    await expect.poll(() => container.querySelector('.meaning')?.textContent).toBe('A test meaning.');
    expect(before).toBe(0);
  });
```

and add `import { loadMeanings } from '../../lib/chart/meanings';` to its imports.

- [ ] **Step 6: Run it to see it pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/chart/FactsList.browser.test.ts`
Expected: PASS in Chromium and WebKit: the row redraws through `createSubscriber` once `loadMeanings` tells it.

- [ ] **Step 7: Run the whole web suite and the type check**

Run: `cd apps/web && pnpm test && pnpm check`
Expected: all pass; 0 errors, 0 warnings.

- [ ] **Step 8: Commit**

```bash
git add -A apps/web/src/lib/chart/meanings.ts apps/web/src/lib/chart/meanings.test.ts apps/web/src/components/chart/FactsList.browser.test.ts apps/web/src/content/meanings/drafts/.gitkeep
git commit -m "feat(web): meanings load after the page, family by family, drafts never

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: The families and the rules every meaning is held to

**Files:**
- Modify: `packages/engine/src/ids/index.ts`; Create: `packages/engine/src/ids/vocab-export.test.ts`
- Create: `apps/web/src/lib/chart/meaning-families.ts`, `meaning-families.test.ts`
- Create: `apps/web/src/lib/chart/meanings-content.test.ts`

**Interfaces:**
- Produces (engine): `@yuhd/engine/ids` also exports every list in `vocab.ts` and `HD_CHANNELS: readonly [number, number][]`.
- Produces (web): `type Tradition = 'hd' | 'jy' | 'bz'`; `type Family = { name: string; tradition: Tradition; keys: readonly string[]; label: (key: string) => string }`; `FAMILIES: readonly Family[]`; `familyNamed(name: string): Family | undefined`; `TRADITION_WORDS: Record<Tradition, string>` (`'Human Design' | 'Jyotish' | 'BaZi'`); `ruleProblems(tradition: Tradition, text: string): string[]`.

- [ ] **Step 1: Write the failing engine test, then export the vocabulary**

```ts
// packages/engine/src/ids/vocab-export.test.ts
import { describe, expect, it } from 'vitest';
import { GRAHAS, HD_CHANNELS, NAKSHATRAS, SIGNS } from './index.ts';

describe('the vocabulary @yuhd/engine/ids gives the site', () => {
  it('lists the signs, nakshatras, grahas and the 36 channels', () => {
    expect([SIGNS.length, NAKSHATRAS.length, GRAHAS.length, HD_CHANNELS.length]).toEqual([12, 27, 9, 36]);
  });
});
```

Run: `cd packages/engine && pnpm exec vitest run --project node src/ids/vocab-export.test.ts` — Expected: FAIL (no such exports). Then add to `packages/engine/src/ids/index.ts`:

```ts
export { CHANNELS as HD_CHANNELS } from '../hd/vendor/mechanics.ts';
export * from './vocab.ts';
```

Run it again — Expected: PASS.

- [ ] **Step 2: Write the failing family tests**

```ts
// apps/web/src/lib/chart/meaning-families.test.ts
import { describe, expect, it } from 'vitest';
import { FAMILIES, familyNamed, ruleProblems } from './meaning-families.ts';

describe('the families of meanings (3c spec §2)', () => {
  it('holds 537 keys in 24 families: Human Design 151, Jyotish 267, BaZi 119', () => {
    const count = (t: string) => FAMILIES.filter((f) => f.tradition === t).reduce((n, f) => n + f.keys.length, 0);
    expect([FAMILIES.length, count('hd'), count('jy'), count('bz')]).toEqual([24, 151, 267, 119]);
  });

  it('names each family’s keys as the chart spells them, and labels them plainly', () => {
    const label = (family: string, key: string) => familyNamed(family)?.label(key);
    expect([
      familyNamed('hd-channels')?.keys.includes('hd:channel:34-57'),
      familyNamed('bz-pillars')?.keys.includes('bz:pillar:jia-zi'),
      familyNamed('bz-pillars')?.keys.includes('bz:pillar:jia-chou'),
      familyNamed('bz-clashes')?.keys,
      label('jy-grahas-in-signs', 'jy:mars:sign:aries'),
      label('hd-gates', 'hd:gate:34'),
    ]).toEqual([
      true,
      true,
      false,
      ['bz:clash:year-month', 'bz:clash:year-day', 'bz:clash:year-hour', 'bz:clash:month-day', 'bz:clash:month-hour', 'bz:clash:day-hour'],
      'Mars in Aries',
      'Gate 34',
    ]);
  });
});

describe('the rules a meaning is held to (3c spec §4)', () => {
  const ok =
    'Human Design says a Projector sees others clearly and guides well when asked. The gift is insight that lands because it was invited; the caution is bitterness when advice goes unwanted. Its strategy is to wait for recognition before stepping in, so that the guidance offered finds open ears and real use.';

  it('passes a meaning that keeps them', () => {
    expect(ruleProblems('hd', ok)).toEqual([]);
  });

  it('names each rule a meaning breaks: its length, a word to the reader, its tradition unnamed, a topic readings never cover', () => {
    expect([
      ruleProblems('hd', 'Too short to say anything.'),
      ruleProblems('hd', `${ok} It suits you.`),
      ruleProblems('jy', ok),
      ruleProblems('hd', ok.replace('real use', 'a long lifespan')),
    ]).toEqual([
      ['5 words: 35 to 80', 'doesn’t name Human Design'],
      ['speaks to the reader: you'],
      ['doesn’t name Jyotish'],
      ['a topic readings never cover: lifespan'],
    ]);
  });
});
```

- [ ] **Step 3: Run it to see it fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/chart/meaning-families.test.ts`
Expected: FAIL, "Cannot find module './meaning-families.ts'".

- [ ] **Step 4: Write `meaning-families.ts`**

```ts
import {
  BAZI_ELEMENTS,
  BRANCHES,
  CENTERS,
  DIGNITIES,
  GRAHAS,
  HD_AUTHORITIES,
  HD_CHANNELS,
  HD_DEFINITIONS,
  HD_TYPES,
  NAKSHATRAS,
  PILLARS,
  SIGNS,
  STEMS,
  STRENGTHS,
  TEN_GODS,
} from '@yuhd/engine/ids';
import {
  AUTHORITY_NAMES,
  CENTER_NAMES,
  CROSS_ANGLE_NAMES,
  DEFINITION_NAMES,
  DIGNITY_NAMES,
  ELEMENT_NAMES,
  GRAHA_NAMES,
  HD_TYPE_NAMES,
  nakshatraName,
  nameIn,
  PILLAR_LABELS,
  pillarName,
  SIGN_NAMES,
  STEMS as STEM_NAMES,
  TEN_GOD_NAMES,
} from './names.ts';

export type Tradition = 'hd' | 'jy' | 'bz';
export type Family = { name: string; tradition: Tradition; keys: readonly string[]; label: (key: string) => string };

/** The words a meaning of each tradition names it by (3c spec §4: attributed). */
export const TRADITION_WORDS: Record<Tradition, string> = { hd: 'Human Design', jy: 'Jyotish', bz: 'BaZi' };

const last = (key: string): string => key.split(':').at(-1) ?? key;
const ordinal = (n: number): string => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const PROFILES = ['1-3', '1-4', '2-4', '2-5', '3-5', '3-6', '4-6', '4-1', '5-1', '5-2', '6-2', '6-3'];
/** The sixty pillars in their cycle, 甲子 first: a stem and a branch of the same polarity. */
const SIXTY = Array.from({ length: 60 }, (_, k) => `${STEMS[k % 10]}-${BRANCHES[k % 12]}`);
const PAIRS = PILLARS.flatMap((x, i) => PILLARS.slice(i + 1).map((y) => `${x}-${y}`));
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

/** Every family of meanings (3c spec §2), in the spec's order, its keys spelled from the engine's vocabulary. */
export const FAMILIES: readonly Family[] = [
  { name: 'hd-types', tradition: 'hd', keys: HD_TYPES.map((t) => `hd:type:${t}`), label: (k) => nameIn(HD_TYPE_NAMES, last(k)) },
  { name: 'hd-authorities', tradition: 'hd', keys: HD_AUTHORITIES.map((a) => `hd:authority:${a}`), label: (k) => nameIn(AUTHORITY_NAMES, last(k)) },
  { name: 'hd-profiles', tradition: 'hd', keys: PROFILES.map((p) => `hd:profile:${p}`), label: (k) => `Profile ${last(k).replace('-', '/')}` },
  { name: 'hd-definitions', tradition: 'hd', keys: HD_DEFINITIONS.map((d) => `hd:definition:${d}`), label: (k) => nameIn(DEFINITION_NAMES, last(k)) },
  {
    name: 'hd-centers',
    tradition: 'hd',
    keys: CENTERS.flatMap((c) => [`hd:center:${c}:defined`, `hd:center:${c}:open`]),
    label: (k) => `${nameIn(CENTER_NAMES, k.split(':')[2] ?? '')}, ${last(k)}`,
  },
  { name: 'hd-channels', tradition: 'hd', keys: HD_CHANNELS.map(([a, b]) => `hd:channel:${a}-${b}`), label: (k) => `Channel ${last(k).replace('-', '–')}` },
  { name: 'hd-gates', tradition: 'hd', keys: range(64).map((g) => `hd:gate:${g}`), label: (k) => `Gate ${last(k)}` },
  { name: 'hd-cross-angles', tradition: 'hd', keys: ['rax', 'lax', 'jx'].map((a) => `hd:cross:${a}`), label: (k) => nameIn(CROSS_ANGLE_NAMES, last(k)) },
  { name: 'jy-ascendants', tradition: 'jy', keys: SIGNS.map((s) => `jy:lagna:sign:${s}`), label: (k) => `${nameIn(SIGN_NAMES, last(k))} rising` },
  {
    name: 'jy-grahas-in-signs',
    tradition: 'jy',
    keys: GRAHAS.flatMap((g) => SIGNS.map((s) => `jy:${g}:sign:${s}`)),
    label: (k) => `${nameIn(GRAHA_NAMES, k.split(':')[1] ?? '')} in ${nameIn(SIGN_NAMES, last(k))}`,
  },
  { name: 'jy-nakshatras', tradition: 'jy', keys: NAKSHATRAS.map((n) => `jy:nakshatra:${n}`), label: (k) => nakshatraName(last(k)) },
  { name: 'jy-houses', tradition: 'jy', keys: range(12).map((h) => `jy:house:${h}`), label: (k) => `The ${ordinal(Number(last(k)))} house` },
  {
    name: 'jy-conditions',
    tradition: 'jy',
    keys: [...DIGNITIES.map((d) => `jy:dignity:${d}`), 'jy:retrograde', 'jy:vargottama'],
    label: (k) => (k === 'jy:retrograde' ? 'Retrograde' : k === 'jy:vargottama' ? 'Vargottama' : nameIn(DIGNITY_NAMES, last(k))),
  },
  { name: 'jy-mahadashas', tradition: 'jy', keys: GRAHAS.map((g) => `jy:dasha:${g}`), label: (k) => `${nameIn(GRAHA_NAMES, last(k))} mahadasha` },
  {
    name: 'jy-antardashas',
    tradition: 'jy',
    keys: GRAHAS.flatMap((m) => GRAHAS.map((a) => `jy:dasha:${m}:${a}`)),
    label: (k) => `${nameIn(GRAHA_NAMES, k.split(':')[2] ?? '')}–${nameIn(GRAHA_NAMES, last(k))}`,
  },
  { name: 'jy-pratyantars', tradition: 'jy', keys: GRAHAS.map((g) => `jy:pratyantar:${g}`), label: (k) => `${nameIn(GRAHA_NAMES, last(k))} pratyantar` },
  {
    name: 'bz-pillars',
    tradition: 'bz',
    keys: SIXTY.map((p) => `bz:pillar:${p}`),
    label: (k) => {
      const [stem, branch] = last(k).split('-') as [never, never];
      return pillarName(stem, branch);
    },
  },
  {
    name: 'bz-day-masters',
    tradition: 'bz',
    keys: STEMS.map((s) => `bz:day-master:${s}`),
    label: (k) => `${STEM_NAMES[last(k) as keyof typeof STEM_NAMES].han} ${STEM_NAMES[last(k) as keyof typeof STEM_NAMES].pinyin} day master`,
  },
  {
    name: 'bz-stems',
    tradition: 'bz',
    keys: STEMS.map((s) => `bz:stem:${s}`),
    label: (k) => `${STEM_NAMES[last(k) as keyof typeof STEM_NAMES].han} ${STEM_NAMES[last(k) as keyof typeof STEM_NAMES].pinyin}`,
  },
  {
    name: 'bz-ten-gods',
    tradition: 'bz',
    keys: TEN_GODS.map((g) => `bz:ten-god:${g}`),
    label: (k) => `${TEN_GOD_NAMES[last(k) as keyof typeof TEN_GOD_NAMES].han} ${TEN_GOD_NAMES[last(k) as keyof typeof TEN_GOD_NAMES].english}`,
  },
  { name: 'bz-strength', tradition: 'bz', keys: STRENGTHS.map((s) => `bz:strength:${s}`), label: (k) => `A ${last(k)} day master` },
  {
    name: 'bz-elements',
    tradition: 'bz',
    keys: ['strongest', 'weakest', 'missing'].flatMap((w) => BAZI_ELEMENTS.map((e) => `bz:element:${w}:${e}`)),
    label: (k) => `${k.split(':')[2]}: ${nameIn(ELEMENT_NAMES, last(k))}`,
  },
  { name: 'bz-favorable', tradition: 'bz', keys: BAZI_ELEMENTS.map((e) => `bz:favorable:${e}`), label: (k) => `Favorable: ${nameIn(ELEMENT_NAMES, last(k))}` },
  {
    name: 'bz-clashes',
    tradition: 'bz',
    keys: PAIRS.map((p) => `bz:clash:${p}`),
    label: (k) => {
      const [x, y] = last(k).split('-') as [keyof typeof PILLAR_LABELS, keyof typeof PILLAR_LABELS];
      return `${PILLAR_LABELS[x]} and ${PILLAR_LABELS[y]} clash`;
    },
  },
];

export function familyNamed(name: string): Family | undefined {
  return FAMILIES.find((family) => family.name === name);
}

const TO_THE_READER = /\b(you|your|yours|yourself)\b/i;
const NEVER_COVERED = /\b(death|dying|dies|die|lifespan|longevity|illness|disease|medical|diagnos\w*|cures?|pregnan\w*|fertil\w*|conceiv\w*|miscarr\w*|invest\w*|lottery|gambl\w*)\b/i;

/** What keeps a meaning from the rules of 3c spec §4 that a test can check; empty when it keeps them. */
export function ruleProblems(tradition: Tradition, text: string): string[] {
  const problems: string[] = [];
  const words = text.trim().split(/\s+/).length;
  if (words < 35 || words > 80) problems.push(`${words} words: 35 to 80`);
  const reader = TO_THE_READER.exec(text);
  if (reader) problems.push(`speaks to the reader: ${reader[0]}`);
  if (!text.includes(TRADITION_WORDS[tradition])) problems.push(`doesn’t name ${TRADITION_WORDS[tradition]}`);
  const topic = NEVER_COVERED.exec(text);
  if (topic) problems.push(`a topic readings never cover: ${topic[0]}`);
  return problems;
}
```

Check the names the code imports against `names.ts`' exports and its types (`PILLAR_LABELS`' keys, `pillarName`'s parameters, `nameIn`); if a name differs, use the one `names.ts` has and ledger the ruling. Biome formats the long lines.

- [ ] **Step 5: Run it to see it pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/chart/meaning-families.test.ts`
Expected: PASS, 4 tests.

- [ ] **Step 6: Write the content test, which holds every file to its family and the rules**

```ts
// apps/web/src/lib/chart/meanings-content.test.ts
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MeaningFile } from './meaning-keys.ts';
import { familyNamed, ruleProblems } from './meaning-families.ts';

const ROOT = new URL('../../content/meanings/', import.meta.url);
const DRAFTS = new URL('drafts/', ROOT);
const jsonIn = (dir: URL) => (existsSync(dir) ? readdirSync(dir).filter((file) => file.endsWith('.json')) : []);
const FILES = [
  ...jsonIn(ROOT).map((file) => ({ file, approved: true, url: new URL(file, ROOT) })),
  ...jsonIn(DRAFTS).map((file) => ({ file: `drafts/${file}`, approved: false, url: new URL(file, DRAFTS) })),
];

describe.each(FILES.length > 0 ? FILES : [{ file: '(none yet)', approved: false, url: ROOT }])(
  'the meanings in $file (3c spec §2, §4)',
  ({ file, approved, url }) => {
    if (file === '(none yet)') {
      it('has no files to check yet', () => expect(FILES).toEqual([]));
      return;
    }
    const content = JSON.parse(readFileSync(url, 'utf8')) as MeaningFile;
    const family = familyNamed(content.family);

    it('names a family of the spec, and is named for it', () => {
      expect([family?.name, file.replace(/^drafts\//, '')]).toEqual([content.family, `${content.family}.json`]);
    });

    it('holds only that family’s keys, spelled as the chart spells them (Review Focus 4)', () => {
      expect(Object.keys(content.meanings).filter((key) => !family?.keys.includes(key))).toEqual([]);
    });

    it.runIf(approved)('holds every key of its family, now it is approved', () => {
      expect(family?.keys.filter((key) => !(key in content.meanings))).toEqual([]);
    });

    it('keeps every meaning to the rules', () => {
      const broken = Object.entries(content.meanings).flatMap(([key, text]) =>
        ruleProblems(family?.tradition ?? 'hd', text).map((problem) => `${key}: ${problem}`),
      );
      expect(broken).toEqual([]);
    });
  },
);
```

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/chart/meanings-content.test.ts`
Expected: PASS ("has no files to check yet"). Then prove it bites: write a scratch `drafts/hd-types.json` holding `{"family":"hd-types","meanings":{"hd:type:manifesting_generator":"short"}}`, run again — Expected: FAIL naming the key and the rules broken — then `trash` the scratch file.

- [ ] **Step 7: Run the engine and web suites and the type checks**

Run: `pnpm --filter @yuhd/engine test:node && pnpm --filter @yuhd/engine check && cd apps/web && pnpm test && pnpm check`
Expected: all pass; 0 errors, 0 warnings.

- [ ] **Step 8: Commit**

```bash
git add packages/engine/src/ids apps/web/src/lib/chart/meaning-families.ts apps/web/src/lib/chart/meaning-families.test.ts apps/web/src/lib/chart/meanings-content.test.ts
git commit -m "feat(web): the 24 families of meanings and the rules each is held to

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: The review page

**Files:**
- Create: `apps/web/src/lib/chart/meaning-review.ts`, `meaning-review.test.ts`
- Create: `apps/web/scripts/meanings-review.ts`
- Modify: `apps/web/package.json` (script `meanings:review`)

**Interfaces:**
- Consumes: `FAMILIES`, `familyNamed`, `ruleProblems`, `TRADITION_WORDS` (Task 3); `MeaningFile` (Task 1).
- Produces: `reviewPage(entries: { family: string; status: 'draft' | 'approved'; meanings: Record<string, string> }[]): string` (a whole HTML document); the script `pnpm --filter @yuhd/web meanings:review <out.html> <family>...`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { reviewPage } from './meaning-review.ts';

describe('a family’s review page (3c spec §7)', () => {
  const page = reviewPage([
    {
      family: 'jy-grahas-in-signs',
      status: 'draft',
      meanings: { 'jy:mars:sign:aries': 'Mars <rules> Aries.' },
    },
  ]);

  it('lists each meaning under its plain name, with its key, its word count, and the text escaped', () => {
    expect([
      page.startsWith('<!DOCTYPE html>'),
      page.includes('Mars in Aries'),
      page.includes('jy:mars:sign:aries'),
      page.includes('3 words'),
      page.includes('Mars &lt;rules&gt; Aries.'),
    ]).toEqual([true, true, true, true, true]);
  });

  it('flags the rules a meaning breaks, and the keys its family still lacks', () => {
    expect([page.includes('doesn’t name Jyotish'), page.includes('107 still to write')]).toEqual([true, true]);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/chart/meaning-review.test.ts`
Expected: FAIL, "Cannot find module './meaning-review.ts'".

- [ ] **Step 3: Write `meaning-review.ts`**

```ts
import { familyNamed, ruleProblems } from './meaning-families.ts';

const escape = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A page listing families' meanings for the maintainer to read and comment on (3c spec §7). */
export function reviewPage(entries: { family: string; status: 'draft' | 'approved'; meanings: Record<string, string> }[]): string {
  const sections = entries.map(({ family: name, status, meanings }) => {
    const family = familyNamed(name);
    if (!family) throw new Error(`no family named ${name}`);
    const missing = family.keys.filter((key) => !(key in meanings)).length;
    const items = family.keys
      .filter((key) => key in meanings)
      .map((key) => {
        const text = meanings[key] ?? '';
        const problems = ruleProblems(family.tradition, text);
        return `<li id="${escape(key)}"><h3>${escape(family.label(key))}</h3><p class="key">${escape(key)} · ${text.trim().split(/\s+/).length} words</p><p>${escape(text)}</p>${problems.length ? `<p class="problem">${problems.map(escape).join('; ')}</p>` : ''}</li>`;
      })
      .join('');
    return `<section><h2>${escape(name)} <span>${status}${missing ? `, ${missing} still to write` : ''}</span></h2><ol>${items}</ol></section>`;
  });
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>yuhd meanings: ${escape(entries.map((e) => e.family).join(', '))}</title><style>body{font:18px/1.55 Georgia,serif;max-width:42rem;margin:2rem auto;padding:0 1rem;background:#0b0b0d;color:#efe8d8}h2{font-weight:400;margin-top:3rem}h2 span{font-size:.7em;opacity:.6}ol{padding:0;list-style:none}li{border-top:1px solid #333;padding:1rem 0}h3{margin:0;font-weight:400;color:#f3c98b}.key{margin:.2rem 0;font:13px ui-monospace,monospace;opacity:.6}.problem{color:#ff9a8a}</style></head><body><h1>Meanings to read</h1>${sections.join('')}</body></html>`;
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/chart/meaning-review.test.ts`
Expected: PASS.

- [ ] **Step 5: Write the script and its package entry**

```ts
// apps/web/scripts/meanings-review.ts
/**
 * Builds the review page for families of meanings (3c spec §7), drafts or approved, for the maintainer to read:
 *
 *   pnpm --filter @yuhd/web meanings:review <out.html> <family>...
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { reviewPage } from '../src/lib/chart/meaning-review.ts';

const [out, ...families] = process.argv.slice(2);
if (!out || families.length === 0) throw new Error('usage: meanings:review <out.html> <family>...');
const root = new URL('../src/content/meanings/', import.meta.url);
const entries = families.map((family) => {
  const draft = new URL(`drafts/${family}.json`, root);
  const approved = new URL(`${family}.json`, root);
  const status = existsSync(draft) ? ('draft' as const) : ('approved' as const);
  const file = status === 'draft' ? draft : approved;
  if (!existsSync(file)) throw new Error(`no file for ${family}, as a draft or approved`);
  return { family, status, meanings: JSON.parse(readFileSync(file, 'utf8')).meanings as Record<string, string> };
});
writeFileSync(out, reviewPage(entries));
console.log(`wrote ${out}: ${entries.map((e) => `${e.family} (${Object.keys(e.meanings).length})`).join(', ')}`);
```

In `apps/web/package.json` scripts add `"meanings:review": "node scripts/meanings-review.ts"`. Smoke it with no draft yet: run `pnpm --filter @yuhd/web meanings:review <scratchpad>/meanings-check.html hd-types` (the session's scratchpad directory) and expect the error "no file for hd-types, as a draft or approved"; Task 7 runs it on real drafts.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/lib/chart/meaning-review.ts apps/web/src/lib/chart/meaning-review.test.ts apps/web/scripts/meanings-review.ts apps/web/package.json
git commit -m "feat(web): a review page for families of meanings

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: License and words

**Files:**
- Create: `apps/web/src/content/meanings/LICENSE`
- Modify: `apps/web/src/components/SiteFooter.astro`, `apps/web/e2e/home.spec.ts`, `README.md`, `PRODUCT.md`, `docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md` §4.6

- [ ] **Step 1: Change the e2e footer test first**

In `home.spec.ts`, the footer test's pattern becomes
`/Licensed AGPL-3\.0; its meanings CC BY-SA 4\.0\. (This site runs (v\S+( and \d+ changes? since)?, )?commit|Read the source)/`.

- [ ] **Step 2: Run it to see it fail**

Run: `cd apps/web && pnpm build && pnpm exec playwright test e2e/home.spec.ts -g "license and source" --project desktop-chromium`
Expected: FAIL (the footer still reads "Licensed AGPL-3.0.").

- [ ] **Step 3: Write the license, the footer line and the documents**

`apps/web/src/content/meanings/LICENSE`:

```text
The meanings in this folder (the JSON files here and in drafts/) are written for yuhd and licensed under the
Creative Commons Attribution-ShareAlike 4.0 International license (CC BY-SA 4.0):
https://creativecommons.org/licenses/by-sa/4.0/

You may share and adapt them, for any purpose, if you credit yuhd (https://yuhd.com), link the license, say
what you changed, and share what you make from them under the same license. The rest of yuhd's code is
AGPL-3.0 (see the repository's LICENSE).
```

In `SiteFooter.astro`, `Licensed AGPL-3.0.{' '}` becomes `Licensed AGPL-3.0; its meanings CC BY-SA 4.0.{' '}`. In `README.md`'s license section add: "The chart meanings in `apps/web/src/content/meanings/` are CC BY-SA 4.0 (its `LICENSE`)." In `PRODUCT.md`'s v1 line, keep "chart pages with plain-language meanings" and add after the product principles: "Meanings are yuhd's own words, read by the maintainer, CC BY-SA 4.0." In the overview §4.6 first bullet add: "Phase 3c (spec `2026-12-24-yuhd-meanings-3c-design.md`): written in the working session and read by the maintainer, family by family."

- [ ] **Step 4: Run it to see it pass**

Run: `cd apps/web && pnpm build && pnpm exec playwright test e2e/home.spec.ts -g "license and source" --project desktop-chromium`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/content/meanings/LICENSE apps/web/src/components/SiteFooter.astro apps/web/e2e/home.spec.ts README.md PRODUCT.md docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md
git commit -m "docs: the meanings are CC BY-SA 4.0, and the footer says so

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: The code's finish

- [ ] **Step 1: The gates**

Run, from the repository root: `pnpm lint`, then in `apps/web`: `pnpm check && pnpm test && pnpm build && pnpm e2e && pnpm lighthouse`, and `pnpm --filter @yuhd/engine test:node`.
Expected: lint clean but for the untracked `tt*.json`; check 0/0; every suite green; Lighthouse's assertions all pass (meanings load after the page, so its budgets don't move).

- [ ] **Step 2: The final review**

Run the executing-plans skill's final review over Tasks 1 to 5 (the review package from the merge base, the code-reviewer template, the most capable model, this plan's Review Focus verbatim), sort its findings, fix Critical and Important ones with a test that fails first, ledger the minors.

- [ ] **Step 3: Merge and push, at the maintainer's word**

Ask; on the word, fast-forward main, push, and watch the site run deploy. The site's slots stay empty until the first family is approved.

### Task 7: Family group 1 — the headline facts (84)

**Families:** `hd-types` (5), `hd-authorities` (8), `hd-profiles` (12), `hd-definitions` (5), `bz-day-masters` (10), `bz-strength` (3), `bz-elements` (15), `bz-favorable` (5), `jy-ascendants` (12), `jy-mahadashas` (9).

**Files:** `apps/web/src/content/meanings/drafts/<family>.json` for each, moved to `apps/web/src/content/meanings/<family>.json` on approval.

- [ ] **Step 1: Write each family's draft, in this session**

For each family, write `drafts/<family>.json` as `{ "family": "<family>", "meanings": { "<key>": "<text>" } }` with every key `familyNamed('<family>').keys` lists, in that order, each text keeping Global Constraints' writing rules. No API call and no script writes them.

- [ ] **Step 2: Hold them to the rules**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/chart/meanings-content.test.ts`
Expected: PASS. A failure names the key and the rule; rewrite that text and run again.

- [ ] **Step 3: Build the review page and publish it privately**

Run: `pnpm --filter @yuhd/web meanings:review <scratchpad>/meanings-group-1.html hd-types hd-authorities hd-profiles hd-definitions bz-day-masters bz-strength bz-elements bz-favorable jy-ascendants jy-mahadashas`.
Read the claude-artifacts guide's `pages` topic before the session's first publish, then publish the file with `publish_files` (title "yuhd meanings: the headline facts", icon "book"), and give the maintainer the link. On a republish, give the slug and the live version.

- [ ] **Step 4: Revise on the maintainer's comments**

Read them with `read_comments`; rewrite each entry commented on in its draft, run Step 2's test, rebuild and republish the page. Repeat until the maintainer approves the group (or some of its families: approve those, keep revising the rest).

- [ ] **Step 5: Approve: move the files out of drafts, prove the site, and commit**

Drafts are never committed, so each approved family moves with a plain `mv` (the final review's amendment; `git mv` of an untracked file fails):

```bash
mv apps/web/src/content/meanings/drafts/hd-types.json apps/web/src/content/meanings/hd-types.json
```

(one `mv` per approved family). Then run the whole web suite, not only the content test, so a component test that leaned on a family's absence shows up here and not in CI: `cd apps/web && pnpm test` — Expected: PASS. At this first approval also add an e2e test to `e2e/chart.spec.ts` that a seeded profile's `/chart` shows a `.meaning` under its type row once the page has loaded (`seedProfile`, then `expect(page.locator('[data-fact="hd.type"] .meaning')).toBeVisible()`), run it (Expected: PASS), and run `pnpm build && pnpm lighthouse` once (Expected: every assertion passes, meanings loading after the page). Commit:

```bash
git add -A apps/web/src/content/meanings apps/web/e2e/chart.spec.ts
git commit -m "content(meanings): the headline facts, approved by the maintainer

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 6: Push at the maintainer's word**

On the word: push to main and watch the deploy; on yuhd.com, a chart's type, authority, profile, definition, day master, strength, elements, favorable element, ascendant and mahadasha rows show their meanings once the page has loaded.

### Task 8: Family group 2 — centers and channels (54)

**Families:** `hd-centers` (18), `hd-channels` (36). Channels are named by their gates, never by Jovian Archive's names; each channel's meaning comes from what its two gates' hexagrams join.

- [ ] **Step 1: Write each family's draft, in this session** — as Task 7 Step 1, for these families.
- [ ] **Step 2: Hold them to the rules** — Run: `cd apps/web && pnpm exec vitest run --project node src/lib/chart/meanings-content.test.ts`; Expected: PASS.
- [ ] **Step 3: Build the review page and publish it privately** — `pnpm --filter @yuhd/web meanings:review <scratchpad>/meanings-group-2.html hd-centers hd-channels`; publish as "yuhd meanings: centers and channels"; give the link.
- [ ] **Step 4: Revise on the maintainer's comments** — as Task 7 Step 4.
- [ ] **Step 5: Approve** — `mv` each approved draft out of `drafts/` (drafts are untracked), run `cd apps/web && pnpm test` (PASS), commit "content(meanings): centers and channels, approved by the maintainer".
- [ ] **Step 6: Push at the maintainer's word.**

### Task 9: Family group 3 — gates (64)

**Families:** `hd-gates` (64). Each gate's meaning is drawn from its I Ching hexagram's old public-domain sense (the hexagram of the same number), in our words, never from Human Design's keynotes.

- [ ] **Step 1: Write the draft, in this session.**
- [ ] **Step 2: Hold it to the rules** — the content test; Expected: PASS.
- [ ] **Step 3: Review page** — `meanings:review <scratchpad>/meanings-group-3.html hd-gates`; publish as "yuhd meanings: the 64 gates".
- [ ] **Step 4: Revise on the comments.**
- [ ] **Step 5: Approve** — `mv` out of `drafts/`, `cd apps/web && pnpm test`, commit "content(meanings): the 64 gates, approved by the maintainer".
- [ ] **Step 6: Push at the maintainer's word.**

### Task 10: Family group 4 — grahas in signs (108)

**Families:** `jy-grahas-in-signs` (108): the nine grahas, Rahu and Ketu included, in each of the twelve sidereal signs, with each graha's dignity there where it has one (exalted, debilitated, own sign, moolatrikona).

- [ ] **Step 1: Write the draft, in this session** (it may be written graha by graha across several turns; the file stays a draft until all 108 are read).
- [ ] **Step 2: Hold it to the rules** — the content test; Expected: PASS.
- [ ] **Step 3: Review page** — `meanings:review <scratchpad>/meanings-group-4.html jy-grahas-in-signs`; publish as "yuhd meanings: grahas in signs".
- [ ] **Step 4: Revise on the comments.**
- [ ] **Step 5: Approve** — `mv` out of `drafts/`, `cd apps/web && pnpm test`, commit "content(meanings): grahas in signs, approved by the maintainer".
- [ ] **Step 6: Push at the maintainer's word.**

### Task 11: Family group 5 — nakshatras (27)

**Families:** `jy-nakshatras` (27), each with its symbol, deity and ruling graha as Jyotish gives them.

- [ ] **Step 1: Write the draft, in this session.**
- [ ] **Step 2: Hold it to the rules** — the content test; Expected: PASS.
- [ ] **Step 3: Review page** — `meanings:review <scratchpad>/meanings-group-5.html jy-nakshatras`; publish as "yuhd meanings: the 27 nakshatras".
- [ ] **Step 4: Revise on the comments.**
- [ ] **Step 5: Approve** — `mv` out of `drafts/`, `cd apps/web && pnpm test`, commit "content(meanings): the 27 nakshatras, approved by the maintainer".
- [ ] **Step 6: Push at the maintainer's word.**

### Task 12: Family group 6 — houses and conditions (21)

**Families:** `jy-houses` (12), `jy-conditions` (9: the seven dignities, retrograde, vargottama). The 8th and 12th houses are written around the topics readings never cover (no death or illness).

- [ ] **Step 1: Write the drafts, in this session.**
- [ ] **Step 2: Hold them to the rules** — the content test; Expected: PASS.
- [ ] **Step 3: Review page** — `meanings:review <scratchpad>/meanings-group-6.html jy-houses jy-conditions`; publish as "yuhd meanings: houses and conditions".
- [ ] **Step 4: Revise on the comments.**
- [ ] **Step 5: Approve** — `mv` out of `drafts/`, `cd apps/web && pnpm test`, commit "content(meanings): houses and conditions, approved by the maintainer".
- [ ] **Step 6: Push at the maintainer's word.**

### Task 13: Family group 7 — antardashas and pratyantars (90)

**Families:** `jy-antardashas` (81: each mahadasha with each antardasha, the same lord's own sub-period included), `jy-pratyantars` (9). Periods are described as a period's tone, never as events foretold.

- [ ] **Step 1: Write the drafts, in this session** (mahadasha by mahadasha across turns).
- [ ] **Step 2: Hold them to the rules** — the content test; Expected: PASS.
- [ ] **Step 3: Review page** — `meanings:review <scratchpad>/meanings-group-7.html jy-antardashas jy-pratyantars`; publish as "yuhd meanings: dasha periods".
- [ ] **Step 4: Revise on the comments.**
- [ ] **Step 5: Approve** — `mv` out of `drafts/`, `cd apps/web && pnpm test`, commit "content(meanings): dasha periods, approved by the maintainer".
- [ ] **Step 6: Push at the maintainer's word.**

### Task 14: Family group 8 — pillars, stems, ten gods and clashes (86)

**Families:** `bz-pillars` (60), `bz-stems` (10), `bz-ten-gods` (10), `bz-clashes` (6, the pillar pairs of ruling 1).

- [ ] **Step 1: Write the drafts, in this session.**
- [ ] **Step 2: Hold them to the rules** — the content test; Expected: PASS.
- [ ] **Step 3: Review page** — `meanings:review <scratchpad>/meanings-group-8.html bz-pillars bz-stems bz-ten-gods bz-clashes`; publish as "yuhd meanings: pillars, stems, ten gods and clashes".
- [ ] **Step 4: Revise on the comments.**
- [ ] **Step 5: Approve** — `mv` out of `drafts/`, `cd apps/web && pnpm test`, commit "content(meanings): pillars, stems, ten gods and clashes, approved by the maintainer".
- [ ] **Step 6: Push at the maintainer's word.**

### Task 15: Family group 9 — cross angles (3), and 3c done

**Families:** `hd-cross-angles` (3: right angle, left angle, juxtaposition), written from what the angle means, without Jovian Archive's cross texts.

- [ ] **Step 1: Write the draft, in this session.**
- [ ] **Step 2: Hold it to the rules** — the content test; Expected: PASS.
- [ ] **Step 3: Review page** — `meanings:review <scratchpad>/meanings-group-9.html hd-cross-angles`; publish as "yuhd meanings: cross angles".
- [ ] **Step 4: Revise on the comments.**
- [ ] **Step 5: Approve** — `mv` out of `drafts/`, `cd apps/web && pnpm test` (all 24 families now complete), commit "content(meanings): cross angles, approved by the maintainer; all 24 families done".
- [ ] **Step 6: Mark 3c built** — in the overview §3 v1 line and §4.6, and PRODUCT.md, say meanings are built (spec §9); commit "docs: phase 3c built".
- [ ] **Step 7: Push at the maintainer's word.**

## After the last task

Every family approved and live; the overview and PRODUCT.md say 3c is built; the plan's ledger is kept with the plan's other records, and its workspace removed. Next: phase 5, the launch.

## The build record (2026-12-24)

Built natively. All 15 tasks complete; 24 families, 537 meanings, every one read and approved by the maintainer. The final review of the code (Tasks 1-6) ran on the most capable model; Tasks 7-15 added only content and these docs.

**Rulings made while building it**, each with what it costs if wrong:

- Task 3: the engine's tests live under packages/engine/test/, so the vocabulary export test is test/ids/vocab-export.test.ts. Cost: one moved file.
- Task 3: the ids module may import only from ids/ (its no-WASM guard), so HD_CHANNELS moved into ids/vocab.ts and the vendored mechanics.ts takes CHANNELS from it. Cost: a vendored file edited, its MIT notice kept.
- Task 5: PRODUCT.md principle 5 already named CC BY-SA 4.0 for written interpretation, so it gained the meanings in a clause. Cost: words.
- Final: a row shows only its first ID's meaning (spec §3), so many element, nakshatra, house and condition meanings appear only in reading notes. Cost: rows can feel sparse.
- Final: a vargottama graha's D9 row shows the vargottama meaning, since vargottama is itself a D9 fact. Cost: none.
- Final: the now strip's pratyantar line shows only its lord's meaning (spec §3's fallback). Cost: a shallower line there.
- Final: drafts stay untracked until approved; approval moves them with mv and git add (the plan's git mv of an untracked file would fail). Cost: none.
- Final: the service worker precaches every family chunk, as its rule already does, so meanings work offline. Cost: a little more first-visit cache.
- Final: the meanings LICENSE gives a short notice and the Creative Commons link, not the full legal code. Cost: the maintainer may add the legal code.
- Final: banned-word false positives (invested, fertile ground) are written around, not allowed. Cost: a word swap now and then.
- Final: the engine's pnpm check fails on vitest.config.ts; that predates this plan. Cost: none here.
- Final: the footer called the meanings CC BY-SA 4.0 before any shipped; true of the folder already. Cost: none.
- Final: the approval steps were amended to mv plus git add and the whole web suite. Cost: a slower approval step.
- Group 4: Rahu and Ketu sign meanings claim no dignity, only what some schools hold, since the engine gives the nodes none. Cost: a few sentences to reword.
- Group 8: each of the sixty pillars names its nayin image, from the traditional table, which the engine does not compute. Cost: one phrase per pillar to drop.
- Tasks 9-15: each approval commit ran the content test; the whole web suite (230 files, 2948 tests) and repo lint ran once on the final tree, since the commits differ only in where JSON files sit. Cost: an intermediate commit failing a test no one ran.

**Deferred minors** from the final review:

- M1: Review Focus 5's test covers meaningLookup, which meaningFor does not call.
- M2: all families arrive together, so one stalled chunk holds back the rest (the spec says each as it arrives). **Fixed 2026-12-24:** each family shows as soon as it arrives.
- M3: the load warning drops the reason, and nothing retries after a total failure until reload. **Fixed 2026-12-24:** the warning names each failed family and its reason; failed families are tried again when the browser comes back online or after 15 s, three times at most (stable Safari still caches a failed import, so there the retry fails at once).
- M4: the review page hides a stray key (the content test still catches it).
- M5: five new files start with a path comment from the plan; the engine one names src/ids wrongly.
- M7: the banned-topic list lacks health, sick, dead, died and fatal. **Fixed 2026-12-24:** added; no shipped meaning used them.
- M8: no test ties the family table to the engine's ID shapes, or checks keys are unique across families.
- M9: meaning-families casts the pillar to [never, never] where names.ts has Stem and Branch.
- M10: spec §7 gives meanings:review with one family; the script takes an output path and several; the README does not list it.
- M11: Review Focus 2's server test is implicit, and the node tests share module state.
