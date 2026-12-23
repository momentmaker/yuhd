# yuhd phase 3b, part 1d: the Download, the last minors and the finish — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Part 1 of readings ships: the copy path's Download (a `.zip` of the prompt and the three chart images with their fonts), plan 1b's five deferred minors and plan 1c's hand-off, and the finish (the Reading link on `/chart`, Lighthouse for `/reading` with CI budgets, PRODUCT.md, the overview and the README, and the design finish review with DESIGN.md).

**Architecture:** The Download is built bottom-up, each layer tested on its own: a dependency-free zip writer and the font-subset logic as pure TypeScript in `apps/web/src/lib/reading/` (Vitest's node project); the DOM layers in `apps/web/src/components/reading/` (Vitest's browser project, Chromium and WebKit): the page's font faces carried as `data:` addresses (`export-fonts.ts`), a figure's SVG frozen with its page styles and drawn to a PNG on a canvas (`chart-image.ts`), the three charts mounted off the screen from the chart page's own components (`chart-images.ts`, with `BaziImage.svelte` for the pillars), and the zip of the prompt and the images (`reading-zip.ts`). The menu gains Download, and `ReadingPage.svelte` saves the request as waiting once the file is handed over. The minors and the finish each change the module that owns them.

**Tech Stack:** Astro 7.5.2, Svelte 5.61.1, TypeScript 6.0.3, Vitest 5.1.2 (node and browser projects), Playwright 1.66.0 with `@axe-core/playwright`, `@lhci/cli` 0.18.0, `idb` 8.0.4, `@fontsource-variable` Ysabeau, Ysabeau SC and Noto Serif SC, the `@yuhd/engine` package through the engine client store, Biome. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-21-yuhd-readings-3b-design.md` (binding): §3.3 (the Download), §3.5 and §6.2 (the minors' notes and imports), §2.1 (the Reading link), §8.3 (Lighthouse) and §1.2 and step 8 (the docs and the finish). The approved comps are in `docs/design/3b-reading/` (README decisions 1 to 9; decision 7 places Download), and the surface brief is the one `.claude/skills/impeccable/scripts/impeccable context --target apps/web/src/pages/reading.astro` prints.

**Builds on:** plans 1b and 1c, merged and live at `3220635`. The ledgers `.superpowers/sdd/2026-12-22-yuhd-readings-3b-part-1b/progress.md` (five deferred minors) and `.superpowers/sdd/2026-12-22-yuhd-readings-3b-part-1c/progress.md` (its hand-off: the lit-row hold, the home page's keyboard test under load, a class-name audit, and two figure questions for the design review) list what this plan takes up.

**Checked before handoff:** every task's code was built in a scratch copy of `main` at `3220635`, one commit per task (Task 14's commit is its capture spec), and each task's lint, type check and own tests were run at its commit (the counts are in each task's last run step). On the final tree, the same as the fourteenth commit's:
- `pnpm lint` clean; `pnpm --filter @yuhd/web check` 0 errors and 0 warnings (857 files);
- `pnpm --filter @yuhd/web test`: 1,847 tests and the speed test; `pnpm --filter @yuhd/engine test`: 1,471 (2 skipped);
- `pnpm --filter @yuhd/web build`, then the full Playwright suite: 213 passed, 45 skipped by project;
- the full Lighthouse run (`pnpm lighthouse`, the home run and the seeded run): every assertion held, `/reading` at 1.00 for performance and accessibility on every run. A first run under another project's heavy load (load average 15) dipped `/chart` to 0.86 through its blocking time, with the code that had scored 0.94 to 0.96 an hour before; rerun as the load eased, it held (medians 0.90 and 0.93);
- the text-binding grep empty;
- real downloads saved from the built site in Chromium and WebKit, unzipped by Python's `zipfile`, and their three images looked at: the site's fonts, the planets placed, the pillars whole.

Found while building and looking, and fixed in the tasks that own them: the Jyotish image's planets all drawn in its corner (their CSS `transform` was lost; Task 3); the site's CSP refusing the image's `blob:` address and reporting every frozen `style` attribute (Task 3, found by the e2e test under the real headers); `/chart`'s profile switcher wrapping into the heading on a 390 px phone once the Reading link was added (Task 11); and the home page's `.actions` and `.confirm` rules reaching four components' rows (Task 10).

Not run: the design finish review and the motion review (Task 14 runs them), and Lighthouse on CI (the finish reads its first run).

**Rulings made while writing this plan** (the maintainer reviews them with it):
1. **The chart images are the chart page's own figures**, mounted off the screen still, at their desktop size, with the Sun selected (the page's default), and saved at twice that size. The bodygraph and the Rasi chart are `Bodygraph.svelte` and `RasiChart.svelte` themselves.
2. **The BaZi image is drawn again in SVG** (`BaziImage.svelte`): the chart page's `BaziFigure.svelte` is HTML, which an SVG image can't carry. It draws the four pillars as the page does (hour to year, the day master named and lit, Han characters, pinyin, element and animal, hidden stems, and "needs an exact birth time" for a pillar the time can't give). The element balance stays on the page; the prompt carries it.
3. **Each image carries only the font subsets its words need**, as `data:` addresses read from the page's own `@font-face` rules, chosen per family by `unicode-range`: one or two of Noto Serif SC's hundred files, never its Latin ones.
4. **The images obey the site's Content Security Policy as it is**: styles are frozen through the CSSOM (`style.setProperty`), which `style-src` allows, and the SVG loads as a `data:` image, which `img-src 'self' data:` allows. The policy is unchanged.
5. **Download keeps the request waiting only once the file is handed over**: a download whose charts couldn't be drawn leaves nothing waiting, and says Copy prompt still works. While the charts are drawn (about a second) the button waits and the status line says so.
6. **The download's name keeps a label's own letters and digits**, any script, joined by hyphens: `yuhd-reading-tokyo-test-2026-12-22.zip`; a label with none gives `chart`. Nothing in a label can make the name a path.
7. **A table row with no words is text unless a table is open** (as CommonMark with tables reads a rule row with no header above it): a lone rule row or a line of two bars is read as written, never as an empty list.
8. **A `#` naming another profile loads `/reading` afresh**; one naming none (the skip link's) leaves the page and puts the profile back in the address. In-place switching would have to reset a dozen pieces of per-profile state and drop late engine answers; a fresh load can't mix two profiles.
9. **A kept reading's notes are named from the chart it was written for.** One made on this device keeps its own prompt. One from a file (newly marked `imported`) or pasted with no prompt is named from a prompt rebuilt for its own birth, conventions and moment, never from a file's text. A cited placement that no prompt line names (628 of the chart's 843 valid IDs, whatever the questions) is worded from its ID, or left bare rather than guessed at.
10. **The rebuild takes the profile's chart** when the reading was made from the same birth and conventions, as nearly all are. Otherwise it still computes the birth-time sensitivity, because the rebuilt prompt's "Holds if…" details show in the notes.
11. **`/chart`'s lit row is held until the page has kept its size for 1.5 s** (at most 30 s), not for a fixed 4 s. The home page's keyboard test waits for the place list as long as a click would: under load it took up to 31 s and never hung, so the page is unchanged.
12. **Renamed classes keep the space they showed**: each row that took the home form's 18 px margin now writes it itself, measured equal before and after on desktop and phone.
13. **The Reading link shows only for a chart the device keeps**, first among the quiet links. On a phone the profile switcher keeps to one line and cuts a long name short; the name is whole in the heading below.
14. **`/reading`'s CI budgets come from its medians on the reference machine with `/chart`'s room** (no CI run exists before the push): first paint 400 ms, largest paint 900 ms, speed index 700 ms, layout shift 0.1. The first CI run after the push is read, and a budget it misses is set from its medians.
15. **The overview and PRODUCT.md are amended in place**, as phase 3a amended the overview, with spec §1.2's four changes.
16. **The design finish review is a controller task** with its own captures, and it rules on three figure questions plan 1c left for it (each drawn as the comp draws it) and on `/chart`'s phone navigation.

## Global Constraints

- Node ≥ 26, pnpm 10.18.2. Run TypeScript scripts with `node file.ts` (type stripping).
- No new dependency in this plan.
- Biome formats and lints everything. `pnpm lint` (`biome check .`) must report no errors and no warnings. Run `pnpm exec biome check --write <path>` on each file a task touches (one file a call), and keep what Biome rewrites. `pnpm --filter @yuhd/web check` (astro check, then svelte-check with `--fail-on-warnings`) must report 0 errors and 0 warnings; it type-checks the tests and the e2e folder too, and `pnpm build` runs it first. It needs the engine built once (`pnpm --filter @yuhd/engine build`).
- Style: 2 spaces, single quotes, semicolons, trailing commas, 120 columns; kebab-case file names for TypeScript, PascalCase for Svelte components; named exports; explicit return types on exported functions; no `any`; no non-null assertions; type guards instead of casts in app code (tests may cast fixture JSON and DOM elements).
- `.ts` files compile under Astro's `strictest` config. Files in `lib/` import siblings with the `.ts` extension; Svelte files and components import without it. A `Blob` takes only a `Uint8Array<ArrayBuffer>`.
- Text is bound, never parsed: no `{@html}`, `innerHTML`, `outerHTML` or `insertAdjacentHTML` in app code (tests may build fixture markup).
- The site's Content Security Policy (`src/lib/security-headers.ts`) is not changed. App code never sets a `style` attribute as text (`setAttribute('style', …)`): it sets style through the CSSOM. An image the page makes loads from `data:`, never `blob:`.
- `src/lib/reading/` and `src/components/reading/` import values only from `@yuhd/engine/ids`, `@yuhd/engine/version`, `svelte` and `src/lib` or `src/components`; from `@yuhd/engine` they import types only, so `/reading` never imports a value from the engine's index (spec §8.3). The engine runs through the existing engine client store, and its requests on the reading page go in turn (`inTurn`): it answers only the newest request of a kind.
- `PROMPT_VERSION` stays 1, and this plan changes none of the prompt's text: the snapshots in `src/lib/reading/__prompts__/` stay as they are.
- DESIGN.md's rules hold: one Ember per screen (none is added here); Arc Light only for what the sky supplies; Cool Starlight only for Human Design's design side; no cards or panels; hairlines; Italic Is Voice.
- No component takes a class `src/styles/global.css` styles, except `brand`, `visually-hidden` and `go` (Task 10's guard).
- Copy: American English; plain, warm, second person, short sentences (PRODUCT.md).
- Tests describe behavior in their names. Where a test has setup and an action, it marks them with `// #given`, `// #when` and `// #then` comments.
- Vitest 5's browser mode: `render` returns a promise, so await it. `toHaveTextContent` matches an element's whole text; use `toMatchTextContent` for part of it. A timeout goes on `expect.element(locator, { timeout })`, not on the matcher. Svelte's `mount` has an `events` option: a component with an `events` prop is rendered with `render(C, { props: { events, … } })`. A browser test that sets a Content Security Policy keeps it for its whole file.
- Ports: never run anything on 3000 or 4321. e2e uses 4417, Lighthouse 4419, ad-hoc previews 4420.
- Commits: one per task; the body says why; end every message with a `Co-Authored-By:` line naming the model that wrote the commit (for Opus 5.5: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`). Never put backticks in `git commit -m`. Never `--no-verify`. Never push; the controller asks the maintainer.
- Never commit `research-local/`, `.superpowers/`, `.claude/`, `.impeccable/`, `apps/web/public/engine/` or `apps/web/.evals/`.

## Review Focus

1. **The live site's headers:** the Download draws under the real Content Security Policy with no violation reported, in WebKit as in Chromium. Pinned in Task 3 (a browser test under the site's own rules) and Task 5 (the e2e test unzips a real download under the real headers).
2. **A device that can't draw the charts** (no canvas, an image that won't decode, a font that won't load): Download says so, hands over no file and keeps nothing waiting, and Copy prompt still works. Pinned in Task 5 (the page with no canvas, and the menu's message).
3. **A profile label in another script, or of punctuation only, or shaped like a path:** the file name keeps its letters and never leaves the downloads folder. Pinned in Task 5.
4. **A `.yuhd` file crafted to mislabel its tags, or a reading pasted long ago with no prompt:** each note names the fact as the reading's own chart does at its own moment. Pinned in Task 8.
5. **A phone at 390 px:** `/chart`'s navigation stays one line with the Reading link added, a long profile name cut short rather than wrapped into the heading. Pinned in Task 11.

---

### Task 1: A zip writer

The copy path's Download is "`yuhd-reading-<label>-<date>.zip` with `prompt.md` and three images" (spec §3.3), and the reading code adds no runtime dependency (§8.3). `zipFiles` writes a `.zip` with each file stored as it is (the PNGs are compressed already, and the prompt is small): a local header and the bytes for each, then the central directory, then its end record, with CRC-32 checks (`crc32`), names in UTF-8 (flag bit 11, for a profile label with accents) and the local time it was made in DOS form. The tests read the archive back by its records, check the CRC-32 against its standard check value, and pin the central directory's recorded size, which strict readers such as Python's `zipfile` check (an archive the system `unzip` accepted failed there until the size was recorded before the end record).

**Files:**
- Create: `apps/web/src/lib/reading/zip.ts`
- Test: `apps/web/src/lib/reading/zip.test.ts`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: `ZipFile` (`name`, `bytes`), `crc32(bytes)`, `zipFiles(files, made: Date): Uint8Array<ArrayBuffer>` (a `Blob` takes it as it is) in `lib/reading/zip.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/zip.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { crc32, zipFiles } from './zip.ts';

const text = (s: string) => new TextEncoder().encode(s);
/** The names a zip's central directory lists, read back by walking its records. */
function names(zip: Uint8Array): string[] {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const end = zip.byteLength - 22;
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    expect(view.getUint32(at, true)).toBe(0x02014b50);
    const nameLength = view.getUint16(at + 28, true);
    const extra = view.getUint16(at + 30, true);
    const comment = view.getUint16(at + 32, true);
    out.push(new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nameLength)));
    at += 46 + nameLength + extra + comment;
  }
  return out;
}

describe('crc32', () => {
  it('gives the standard check value for "123456789"', () => {
    expect(crc32(text('123456789'))).toBe(0xcbf43926);
  });
});

describe('zipFiles', () => {
  const files = [
    { name: 'prompt.md', bytes: text('# A reading of one birth moment\n') },
    { name: 'bazi.png', bytes: new Uint8Array([137, 80, 78, 71, 0, 255]) },
  ];

  it('lists every file in its central directory, in order', () => {
    expect(names(zipFiles(files, new Date('2026-12-22T10:00:00Z')))).toEqual(['prompt.md', 'bazi.png']);
  });

  it('stores each file as it is, after a local header carrying its checksum and size', () => {
    const zip = zipFiles(files, new Date('2026-12-22T10:00:00Z'));
    const view = new DataView(zip.buffer);
    // #then the first record is a stored file whose checksum, sizes and bytes are the prompt's own
    expect([
      view.getUint32(0, true),
      view.getUint16(8, true),
      view.getUint32(14, true),
      view.getUint32(18, true),
    ]).toEqual([0x04034b50, 0, crc32(files[0]?.bytes ?? new Uint8Array()), files[0]?.bytes.length]);
    const start = 30 + 'prompt.md'.length;
    expect(new TextDecoder().decode(zip.subarray(start, start + (files[0]?.bytes.length ?? 0)))).toBe(
      '# A reading of one birth moment\n',
    );
  });

  it("records the central directory's true size and place, as strict readers check", () => {
    const zip = zipFiles(files, new Date('2026-12-22T10:00:00Z'));
    const view = new DataView(zip.buffer);
    const end = zip.byteLength - 22;
    // #then the directory runs from its recorded offset right up to the end record
    expect(view.getUint32(end + 16, true) + view.getUint32(end + 12, true)).toBe(end);
  });

  it('dates its files in the local time it was made, in the format zip tools read', () => {
    const zip = zipFiles(files, new Date(2026, 11, 22, 10, 30, 14));
    const view = new DataView(zip.buffer);
    const time = view.getUint16(10, true);
    const date = view.getUint16(12, true);
    expect([date >> 9, (date >> 5) & 15, date & 31, time >> 11, (time >> 5) & 63, (time & 31) * 2]).toEqual([
      46, 12, 22, 10, 30, 14,
    ]);
  });

  it('names files in UTF-8, as a profile label with accents needs', () => {
    const zip = zipFiles([{ name: 'é.md', bytes: text('x') }], new Date('2026-12-22T10:00:00Z'));
    expect([new DataView(zip.buffer).getUint16(6, true) & 0x800, names(zip)]).toEqual([0x800, ['é.md']]);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/zip.test.ts`
Expected: FAIL: "Cannot find module './zip.ts'".

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/zip.ts`:

```ts
/** One file in a `.zip`: its name inside the archive and its bytes. */
export type ZipFile = { name: string; bytes: Uint8Array };

const TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

/** The CRC-32 a `.zip` checks each file against. */
export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of bytes) c = (TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A local time in the two 16-bit words a `.zip` dates its files with. */
function dosTime(at: Date): { time: number; date: number } {
  return {
    time: (at.getHours() << 11) | (at.getMinutes() << 5) | Math.floor(at.getSeconds() / 2),
    date: ((at.getFullYear() - 1980) << 9) | ((at.getMonth() + 1) << 5) | at.getDate(),
  };
}

/** Names are UTF-8: general purpose flag bit 11. */
const UTF8 = 0x0800;
const VERSION = 20;

/**
 * A `.zip` of some files, each stored as it is (spec §3.3's Download: `prompt.md` and three PNGs, which are compressed
 * already), with no dependency: local headers and data, then the central directory, then its end record.
 */
export function zipFiles(files: readonly ZipFile[], made: Date): Uint8Array<ArrayBuffer> {
  const { time, date } = dosTime(made);
  const encoder = new TextEncoder();
  const entries = files.map((file) => ({ ...file, name: encoder.encode(file.name), crc: crc32(file.bytes) }));
  const localSize = entries.reduce((sum, e) => sum + 30 + e.name.length + e.bytes.length, 0);
  const centralSize = entries.reduce((sum, e) => sum + 46 + e.name.length, 0);
  const zip = new Uint8Array(localSize + centralSize + 22);
  const view = new DataView(zip.buffer);
  let at = 0;
  const u16 = (value: number): void => {
    view.setUint16(at, value, true);
    at += 2;
  };
  const u32 = (value: number): void => {
    view.setUint32(at, value, true);
    at += 4;
  };
  const bytes = (value: Uint8Array): void => {
    zip.set(value, at);
    at += value.length;
  };
  const offsets: number[] = [];
  for (const e of entries) {
    offsets.push(at);
    u32(0x04034b50);
    u16(VERSION);
    u16(UTF8);
    u16(0);
    u16(time);
    u16(date);
    u32(e.crc);
    u32(e.bytes.length);
    u32(e.bytes.length);
    u16(e.name.length);
    u16(0);
    bytes(e.name);
    bytes(e.bytes);
  }
  const central = at;
  entries.forEach((e, i) => {
    u32(0x02014b50);
    u16(VERSION);
    u16(VERSION);
    u16(UTF8);
    u16(0);
    u16(time);
    u16(date);
    u32(e.crc);
    u32(e.bytes.length);
    u32(e.bytes.length);
    u16(e.name.length);
    u16(0);
    u16(0);
    u16(0);
    u16(0);
    u32(0);
    u32(offsets[i] ?? 0);
    bytes(e.name);
  });
  const directory = at - central;
  u32(0x06054b50);
  u16(0);
  u16(0);
  u16(entries.length);
  u16(entries.length);
  u32(directory);
  u32(central);
  u16(0);
  return zip;
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/zip.test.ts`
Expected: PASS. (6 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/lib/reading/zip.test.ts apps/web/src/lib/reading/zip.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/zip.test.ts apps/web/src/lib/reading/zip.ts
git commit -m "feat(web): a dependency-free zip writer for the reading's download" -m "The copy path's Download (spec 3.3) is a .zip of the prompt and three chart images. The files are stored as they are (PNGs are compressed already), with CRC-32 checks, UTF-8 names and the local time the archive was made, so unzip, Finder and Python's zipfile all read it." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 2: An image's fonts

"The images are drawn from the same SVG components the chart page shows, with their fonts embedded so the Han characters and labels look the same" (spec §3.3). An SVG drawn as an image can't reach the page's fonts, so each image carries its own `@font-face` rules with the files' bytes written in. The page loads Ysabeau, Ysabeau SC and Noto Serif SC from `@fontsource-variable`, the last as 101 files split by `unicode-range`. `covers` reads a `unicode-range` (points, spans, lists and wildcards), `facesFor` keeps a family's faces whose ranges hold the text's characters, and `faceCss` writes a face with its bytes in place of its address (pure, in `lib/reading`, which keeps no DOM). `pageFaces` reads the page's own rules from the style sheets it may read, and `embeddedFonts` takes runs of text by family, so each family gets only the subsets holding the text drawn in it: a label's Latin words don't pull in the Han font's Latin subsets.

**Files:**
- Create: `apps/web/src/components/reading/export-fonts.ts`
- Create: `apps/web/src/lib/reading/font-faces.ts`
- Test: `apps/web/src/components/reading/export-fonts.browser.test.ts`, `apps/web/src/lib/reading/font-faces.test.ts`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: `Face`, `covers(ranges, code)`, `facesFor(text, families, faces)`, `faceCss(face, dataUrl)` in `lib/reading/font-faces.ts`; `Fetcher`, `TextRun` (`family`, `text`), `pageFaces(sheets?)`, `embeddedFonts(runs, fetcher?)` in `components/reading/export-fonts.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/export-fonts.browser.test.ts`:

```ts
import '@fontsource-variable/noto-serif-sc';
import '@fontsource-variable/ysabeau';
import { describe, expect, it, vi } from 'vitest';
import { embeddedFonts, pageFaces } from './export-fonts';

describe("an image's fonts", () => {
  it("reads the page's own font faces, every subset of every family it loads", () => {
    const families = new Set(pageFaces().map((face) => face.family.replaceAll(/["']/g, '')));
    expect([families.has('Noto Serif SC Variable'), families.has('Ysabeau Variable')]).toEqual([true, true]);
    expect(pageFaces().length).toBeGreaterThan(100);
  });

  it('carries only the subsets its text needs, their bytes written into the faces', async () => {
    // #given a BaZi label: its words in Ysabeau, one Han character in Noto Serif SC
    const fetcher = vi.fn(async (url: string) => fetch(url));
    // #when its fonts are embedded, each family for the text drawn in it
    const css = await embeddedFonts(
      [
        { family: 'Ysabeau Variable', text: 'Day master: gēng' },
        { family: '"Noto Serif SC Variable"', text: '庚' },
      ],
      fetcher,
    );
    // #then three files are fetched (Latin, Latin Extended, one Han subset), not the CJK font's hundred
    const faces = css.match(/@font-face/g)?.length ?? 0;
    expect([faces, fetcher.mock.calls.length]).toEqual([3, 3]);
    expect(css.match(/data:font\/woff2;base64,[A-Za-z0-9+/=]{1000,}/g)?.length).toBe(faces);
  });
});
```

`apps/web/src/lib/reading/font-faces.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { covers, type Face, faceCss, facesFor } from './font-faces.ts';

const face = (family: string, ranges: string, url = `${family}-${ranges}.woff2`): Face => ({
  family,
  style: 'normal',
  weight: '200 900',
  ranges,
  url,
});

describe('covers', () => {
  it('reads single points, spans, lists and wildcards', () => {
    const han = '庚'.codePointAt(0) ?? 0;
    expect([
      covers('U+5E9A', han),
      covers('U+0000-00FF, U+5E00-5EFF', han),
      covers('U+5E??', han),
      covers('U+0000-00FF', han),
    ]).toEqual([true, true, true, false]);
  });

  it('takes a face with no range for every character', () => {
    expect(covers('', 0x41)).toBe(true);
  });
});

describe('facesFor', () => {
  const faces = [
    face('Ysabeau Variable', 'U+0000-00FF'),
    face('Ysabeau Variable', 'U+0100-024F'),
    face('Ysabeau Variable', 'U+0370-03FF'),
    face('Noto Serif SC Variable', 'U+5E00-5EFF'),
    face('Noto Serif SC Variable', 'U+4E00-4EFF'),
    face('Other', 'U+0000-00FF'),
  ];

  it("keeps only the families' faces whose ranges hold the text's characters", () => {
    // #given a label with a pinyin vowel and a Han character
    const kept = facesFor('Day master: 庚 gēng', ['Ysabeau Variable', '"Noto Serif SC Variable"'], faces);
    // #then the Latin and Latin Extended faces and the one Han subset holding 庚 are kept, and no other
    expect(kept.map((f) => f.ranges)).toEqual(['U+0000-00FF', 'U+0100-024F', 'U+5E00-5EFF']);
  });

  it('keeps nothing for no text', () => {
    expect(facesFor('  ', ['Ysabeau Variable'], faces)).toEqual([]);
  });
});

describe('faceCss', () => {
  it('writes the face with its bytes in place of its address, so an image can carry it', () => {
    expect(faceCss(face('Ysabeau Variable', 'U+0000-00FF'), 'data:font/woff2;base64,AAAA')).toBe(
      "@font-face{font-family:'Ysabeau Variable';font-style:normal;font-weight:200 900;src:url(data:font/woff2;base64,AAAA) format('woff2');unicode-range:U+0000-00FF}",
    );
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/font-faces.test.ts src/components/reading/export-fonts.browser.test.ts`
Expected: FAIL: "Cannot find module './font-faces.ts'" and the DOM module's import.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/export-fonts.ts`:

```ts
import { type Face, faceCss, facesFor } from '../../lib/reading/font-faces';

/** The first `url(…)` of a face's `src`, made absolute against the style sheet that holds it. */
function fileOf(src: string, base: string): string | null {
  const url = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(src)?.[1];
  return url ? new URL(url, base).href : null;
}

/** The page's own `@font-face` rules, from every style sheet it may read (another origin's sheet keeps its rules). */
export function pageFaces(sheets: Iterable<CSSStyleSheet> = document.styleSheets): Face[] {
  return [...sheets].flatMap((sheet) => {
    let rules: CSSRule[];
    try {
      rules = [...sheet.cssRules];
    } catch {
      return [];
    }
    return rules.flatMap((rule): Face[] => {
      if (!(rule instanceof CSSFontFaceRule)) return [];
      const url = fileOf(rule.style.getPropertyValue('src'), sheet.href ?? location.href);
      if (!url) return [];
      return [
        {
          family: rule.style.getPropertyValue('font-family'),
          style: rule.style.getPropertyValue('font-style') || 'normal',
          weight: rule.style.getPropertyValue('font-weight') || 'normal',
          ranges: rule.style.getPropertyValue('unicode-range'),
          url,
        },
      ];
    });
  });
}

/** Fetches a font file by its address. */
export type Fetcher = (url: string) => Promise<Response>;

/** A font file's bytes as a `data:` address. */
async function dataUrl(url: string, fetcher: Fetcher): Promise<string> {
  const response = await fetcher(url);
  if (!response.ok) throw new Error(`the font ${url} could not be fetched (${response.status})`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:font/woff2;base64,${btoa(binary)}`;
}

/** Some text an image draws, and the family it is drawn in. */
export type TextRun = { family: string; text: string };

/**
 * The `@font-face` rules an image needs, each carrying its file's bytes (spec §3.3: the chart images carry their fonts,
 * so Han characters and labels look as they do on the page). Each family gets only the subsets that hold the text
 * drawn in it, so the Latin subsets of the Han font, and the Han font's hundred files, stay behind.
 */
export async function embeddedFonts(runs: readonly TextRun[], fetcher: Fetcher = (url) => fetch(url)): Promise<string> {
  const page = pageFaces();
  const needed = new Map(runs.flatMap((run) => facesFor(run.text, [run.family], page)).map((face) => [face.url, face]));
  const css = await Promise.all(
    [...needed.values()].map(async (face) => faceCss(face, await dataUrl(face.url, fetcher))),
  );
  return css.join('');
}
```

`apps/web/src/lib/reading/font-faces.ts`:

```ts
/** One `@font-face` of the page: its family, style and weight, the characters it holds, and where its file is. */
export type Face = { family: string; style: string; weight: string; ranges: string; url: string };

/** Whether a `unicode-range` ("U+0000-00FF, U+0131, U+5E??") holds a character; a face with no range holds all. */
export function covers(ranges: string, code: number): boolean {
  const parts = ranges
    .split(',')
    .map((part) => part.trim().replace(/^U\+/i, ''))
    .filter((part) => part !== '');
  if (parts.length === 0) return true;
  return parts.some((part) => {
    const [from = '', to] = part.includes('?')
      ? [part.replaceAll('?', '0'), part.replaceAll('?', 'F')]
      : part.split('-');
    const low = Number.parseInt(from, 16);
    const high = to === undefined ? low : Number.parseInt(to, 16);
    return code >= low && code <= high;
  });
}

const bare = (family: string): string =>
  family
    .trim()
    .replace(/^["']|["']$/g, '')
    .toLowerCase();

/**
 * The faces an image needs to draw `text` in these families (spec §3.3: the images carry their fonts): only those
 * whose ranges hold one of its characters, so a figure with two Han characters carries one subset of Noto Serif SC's
 * hundred, not the whole font.
 */
export function facesFor(text: string, families: readonly string[], faces: readonly Face[]): Face[] {
  const wanted = new Set(families.map(bare));
  const codes = [...new Set([...text].filter((char) => char.trim() !== ''))].map((char) => char.codePointAt(0) ?? 0);
  if (codes.length === 0) return [];
  return faces.filter((face) => wanted.has(bare(face.family)) && codes.some((code) => covers(face.ranges, code)));
}

/** A face as an image can carry it: its file's bytes in place of its address. */
export function faceCss(face: Face, dataUrl: string): string {
  const range = face.ranges ? `;unicode-range:${face.ranges}` : '';
  const family = face.family.trim().replace(/^["']|["']$/g, '');
  return `@font-face{font-family:'${family}';font-style:${face.style};font-weight:${face.weight};src:url(${dataUrl}) format('woff2')${range}}`;
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/font-faces.test.ts src/components/reading/export-fonts.browser.test.ts`
Expected: PASS on Chromium and WebKit. (9 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/export-fonts.browser.test.ts apps/web/src/components/reading/export-fonts.ts apps/web/src/lib/reading/font-faces.test.ts apps/web/src/lib/reading/font-faces.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/export-fonts.browser.test.ts apps/web/src/components/reading/export-fonts.ts apps/web/src/lib/reading/font-faces.test.ts apps/web/src/lib/reading/font-faces.ts
git commit -m "feat(web): a chart image carries only the font subsets its text needs" -m "The download's chart images carry their fonts so Han characters and labels look as they do on the page (spec 3.3). From the page's own font faces, each family drawn in an image gets only the subsets holding its text, written in as data addresses: one subset of Noto Serif SC's hundred, not the whole font." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 3: A chart figure as a PNG

An SVG drawn as an image has none of the page's style sheet, and the chart page's figures are styled by it (classes and CSS variables). `frozenSvg` copies a figure and writes into each element the computed styles that draw it (fills, strokes, opacity, fonts, anchors) and place it (the Jyotish chart moves its planets with a CSS `transform`, which the copy loses with its style unless it is written back), lays the night ground under it, and gathers each text element's words by the family it is drawn in for Task 2's `embeddedFonts`, so the drawing carries only the subsets it needs (庚 and 午 sit in two of Noto Serif SC's). `svgPng` draws the frozen markup onto a canvas at a given scale and saves it as a PNG. Two rules of the site's Content Security Policy shape it, and tests without the policy pass either way: styles are written through the CSSOM (`style.setProperty`), because the policy's `style-src` blocks a `style` attribute set as text (the e2e test reported one violation per element), and the drawing loads from a `data:` address, because `img-src 'self' data:` refuses a `blob:` one. A test file of its own applies the site's image, font, fetch and style rules after its style sheets are in, draws under them and listens for violations (a policy can't be lifted once set). The page's policy doesn't reach the fonts inside an SVG image (a probe with `font-src 'none'` drew the same), so a second test checks the carried font is what draws the Han characters, against the same drawing without it. A drawing with no `foreignObject` leaves the canvas clean, so WebKit lets it be read as Chromium does (checked in a prototype before this task); fonts inside an SVG image can land a moment after it decodes, so the canvas is drawn 150 ms later.

**Files:**
- Create: `apps/web/src/components/reading/chart-image.ts`
- Test: `apps/web/src/components/reading/chart-image.browser.test.ts`, `apps/web/src/components/reading/chart-image.csp.browser.test.ts`

**Interfaces:**
- Consumes: `TextRun`, `embeddedFonts` (Task 2).
- Produces: `frozenSvg(svg, background): Promise<string>`, `ImageSize` (`width`, `height`, `scale`), `svgPng(markup, size): Promise<Blob>` in `components/reading/chart-image.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/chart-image.browser.test.ts`:

```ts
import '@fontsource-variable/noto-serif-sc';
import '../../styles/global.css';
import { afterEach, describe, expect, it } from 'vitest';
import { frozenSvg, svgPng } from './chart-image';

const NS = 'http://www.w3.org/2000/svg';

/** A figure styled only by the page's style sheet, as the chart page's figures are, with Han characters in it. */
function figure(): SVGSVGElement {
  const style = document.head.appendChild(document.createElement('style'));
  style.dataset.testFigure = '';
  style.textContent =
    '.lit-cell { fill: #ffe2b4; } .han { font-family: var(--face-han); font-size: 40px; fill: #f1ead9; }';
  const svg = document.body.appendChild(document.createElementNS(NS, 'svg'));
  svg.dataset.testFigure = '';
  svg.setAttribute('viewBox', '0 0 200 100');
  svg.innerHTML =
    '<rect class="lit-cell" x="10" y="10" width="60" height="60"></rect><text class="han" x="90" y="60">庚午</text>';
  return svg;
}

async function pixels(png: Blob): Promise<Uint8ClampedArray> {
  const bitmap = await createImageBitmap(png);
  const canvas = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height });
  const context = canvas.getContext('2d');
  if (!context) throw new Error('this browser gave the test no canvas');
  context.drawImage(bitmap, 0, 0);
  return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
}

afterEach(() => {
  for (const node of document.querySelectorAll('[data-test-figure]')) node.remove();
});

describe('a chart figure as an image', () => {
  it("writes each element's page style into the drawing, so it keeps its look away from the page", async () => {
    const markup = await frozenSvg(figure(), '#03050b');
    const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
    expect(doc.querySelector('.lit-cell')?.getAttribute('style')).toContain('fill: rgb(255, 226, 180)');
    expect(doc.querySelector('.han')?.getAttribute('style')).toContain('Noto Serif SC Variable');
  });

  it('keeps where the page moved an element to, as the Jyotish chart moves its planets', async () => {
    const svg = figure();
    svg.insertAdjacentHTML(
      'beforeend',
      '<g class="moved" style="transform: translate(30px, 40px)"><circle r="4"></circle></g>',
    );
    const doc = new DOMParser().parseFromString(await frozenSvg(svg, '#03050b'), 'image/svg+xml');
    expect(doc.querySelector('.moved')?.getAttribute('style')).toContain('transform: matrix(1, 0, 0, 1, 30, 40)');
  });

  it('lays the night ground under it, and carries the Han font its text needs', async () => {
    const markup = await frozenSvg(figure(), '#03050b');
    const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
    expect(doc.querySelector('svg > rect')?.getAttribute('fill')).toBe('#03050b');
    // and only Noto Serif SC's subsets holding its two characters, no Latin face, since it draws no Latin words
    const faces = doc.querySelector('style')?.textContent?.match(/font-family:'[^']+'/g) ?? [];
    expect([faces.length >= 1 && faces.length <= 2, faces.every((f) => f.includes('Noto Serif SC Variable'))]).toEqual([
      true,
      true,
    ]);
  });

  it("draws its Han characters in the font it carries, not the browser's fallback", async () => {
    // #given the frozen figure, and the same without the fonts it carries
    const markup = await frozenSvg(figure(), '#03050b');
    const bare = markup.replace(/<style>.*?<\/style>/s, '');
    // #when both are drawn
    const size = { width: 200, height: 100, scale: 1 };
    const carried = await pixels(await svgPng(markup, size));
    const fallback = await pixels(await svgPng(bare, size));
    // #then they differ
    expect(carried.some((value, i) => value !== fallback[i])).toBe(true);
  });

  it('draws as a PNG twice the size of the figure, in WebKit as in Chromium', async () => {
    const png = await svgPng(await frozenSvg(figure(), '#03050b'), { width: 200, height: 100, scale: 2 });
    const bitmap = await createImageBitmap(png);
    expect([png.type, bitmap.width, bitmap.height]).toEqual(['image/png', 400, 200]);
  });
});
```

`apps/web/src/components/reading/chart-image.csp.browser.test.ts`:

```ts
import '@fontsource-variable/noto-serif-sc';
import '../../styles/global.css';
import { expect, it } from 'vitest';
import { contentSecurityPolicy } from '../../lib/security-headers';
import { frozenSvg, svgPng } from './chart-image';

const NS = 'http://www.w3.org/2000/svg';

/**
 * The site's rules for images, fonts, fetches and styles, as the live page sets them. The test's own style sheets are
 * in before it, as the site's are; a policy can't be lifted, so this file holds the one test.
 */
function underTheSitePolicy(): string[] {
  const rules = contentSecurityPolicy()
    .split('; ')
    .filter((rule) => /^(img|font|connect|style)-src /.test(rule));
  const meta = Object.assign(document.createElement('meta'), { httpEquiv: 'Content-Security-Policy' });
  meta.content = rules.join('; ');
  document.head.append(meta);
  const violations: string[] = [];
  document.addEventListener('securitypolicyviolation', (event) => violations.push(event.violatedDirective));
  return violations;
}

it("draws a figure as a PNG under the site's Content Security Policy, which it never trips", async () => {
  // #given a figure styled as the page styles its figures, by class and through the CSSOM, under the site's policy
  const sheet = document.head.appendChild(document.createElement('style'));
  sheet.textContent = '.han { font-family: var(--face-han); fill: #f1ead9; }';
  const svg = document.body.appendChild(document.createElementNS(NS, 'svg'));
  svg.setAttribute('viewBox', '0 0 120 60');
  const text = svg.appendChild(document.createElementNS(NS, 'text'));
  Object.assign(text, { textContent: '庚午' }).classList.add('han');
  text.setAttribute('y', '44');
  text.style.setProperty('font-size', '34px');
  const violations = underTheSitePolicy();
  // #when the figure is drawn
  const png = await svgPng(await frozenSvg(svg, '#03050b'), { width: 120, height: 60, scale: 2 });
  // #then it is a PNG twice its size, and the policy had nothing to block
  const bitmap = await createImageBitmap(png);
  expect([png.type, bitmap.width, bitmap.height, violations]).toEqual(['image/png', 240, 120, []]);
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/chart-image.browser.test.ts src/components/reading/chart-image.csp.browser.test.ts`
Expected: FAIL: the module's import.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/chart-image.ts`:

```ts
import { embeddedFonts, type TextRun } from './export-fonts';

const NS = 'http://www.w3.org/2000/svg';
/** What draws an SVG's shapes and words, and where: the page's style sheet sets these, so the drawing must carry them. */
const DRAWN = [
  'display',
  'visibility',
  'opacity',
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-opacity',
  'stroke-width',
  'stroke-dasharray',
  'stroke-linecap',
  'stroke-linejoin',
  'paint-order',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'letter-spacing',
  'text-anchor',
  'dominant-baseline',
  'transform',
  'transform-box',
  'transform-origin',
] as const;

const firstFamily = (family: string): string => (family.split(',')[0] ?? '').trim().replace(/^["']|["']$/g, '');

/**
 * A chart figure's SVG as a drawing of its own (spec §3.3: "drawn from the same SVG components the chart page shows,
 * with their fonts embedded"): each element's page style written into it, the night ground laid under it, and the
 * fonts its words are drawn in carried as `@font-face` rules, only the subsets they need.
 */
export async function frozenSvg(svg: SVGSVGElement, background: string): Promise<string> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const from = [svg, ...svg.querySelectorAll('*')];
  const to = [copy, ...copy.querySelectorAll('*')];
  const runs: TextRun[] = [];
  from.forEach((element, i) => {
    const target = to[i];
    if (!target) return;
    const computed = getComputedStyle(element);
    // Through the CSSOM, which the site's policy allows: a style attribute set as text is inline style it blocks.
    if (target instanceof SVGElement) {
      for (const name of DRAWN) target.style.setProperty(name, computed.getPropertyValue(name));
    }
    if (element instanceof SVGTextElement && element.textContent?.trim()) {
      runs.push({ family: firstFamily(computed.getPropertyValue('font-family')), text: element.textContent });
    }
  });
  const [x = 0, y = 0, width = svg.clientWidth, height = svg.clientHeight] = (copy.getAttribute('viewBox') ?? '')
    .split(/[\s,]+/)
    .filter((part) => part !== '')
    .map(Number);
  const ground = document.createElementNS(NS, 'rect');
  for (const [name, value] of Object.entries({ x, y, width, height, fill: background })) {
    ground.setAttribute(name, String(value));
  }
  const fonts = document.createElementNS(NS, 'style');
  fonts.textContent = await embeddedFonts(runs);
  copy.prepend(fonts, ground);
  copy.setAttribute('xmlns', NS);
  return new XMLSerializer().serializeToString(copy);
}

/** A drawing's size in CSS pixels, and how many image pixels each becomes. */
export type ImageSize = { width: number; height: number; scale: number };

/**
 * A frozen SVG drawn onto a canvas and saved as a PNG. It loads from a `data:` address, the one kind of image address
 * the site's Content Security Policy takes besides its own. A drawing with no `foreignObject` leaves the canvas clean,
 * so WebKit lets it be read as Chromium does; the fonts inside an SVG image may land a moment after it decodes, so the
 * canvas is drawn after they have.
 */
export async function svgPng(markup: string, size: ImageSize): Promise<Blob> {
  const image = new Image(size.width, size.height);
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  await image.decode();
  await new Promise((resolve) => setTimeout(resolve, 150));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(size.width * size.scale);
  canvas.height = Math.round(size.height * size.scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('this browser gave no canvas to draw the chart on');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('the chart could not be saved as a PNG'))),
      'image/png',
    ),
  );
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/chart-image.browser.test.ts src/components/reading/chart-image.csp.browser.test.ts`
Expected: PASS on Chromium and WebKit. (12 tests in this run, on Chromium and WebKit)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/chart-image.browser.test.ts apps/web/src/components/reading/chart-image.csp.browser.test.ts apps/web/src/components/reading/chart-image.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/chart-image.browser.test.ts apps/web/src/components/reading/chart-image.csp.browser.test.ts apps/web/src/components/reading/chart-image.ts
git commit -m "feat(web): a chart figure becomes a PNG that looks as it does on the page" -m "Each element's page style and place is written into a copy of the figure, the night ground laid under it and the fonts its words need carried with it; the drawing goes onto a canvas from a data: address, which the site's image policy takes, and is saved as a PNG at twice its size. With no foreignObject in it, WebKit lets the canvas be read as Chromium does." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 4: The download's three chart images

The Download holds `human-design.png`, `jyotish.png` (the D1, in the style the visitor chose on `/chart`, which the profiles store keeps as `jyotishStyle`) and `bazi.png` (spec §3.3). `chartImages` mounts each figure off the screen with Svelte's `mount`, flushes it, freezes its SVG (Task 3) and saves it as a PNG at twice its viewBox's size, then unmounts it. The bodygraph and the Rasi chart are the chart page's own components, drawn still, at desktop size, with the Sun selected (the page's default). Ruling: the chart page's BaZi figure (`BaziFigure.svelte`) is HTML, which an SVG image can't carry, so `BaziImage.svelte` draws the same four pillars in SVG: hour to year, each with its name, its ten god ("day master" for the day, lit in the arc color), the stem and branch in Han with their pinyin, the element and animal, and the hidden stems; a pillar the birth time can't give says "needs an exact birth time" in a dashed frame. The element balance stays on the page (the prompt carries it). Checked by eye in both browsers against the live figures before this task was written up.

**Files:**
- Create: `apps/web/src/components/reading/BaziImage.svelte`
- Create: `apps/web/src/components/reading/chart-images.ts`
- Test: `apps/web/src/components/reading/chart-images.browser.test.ts`

**Interfaces:**
- Consumes: `ZipFile` (Task 1); `frozenSvg`, `svgPng` (Task 3).
- Produces: `chartImages(envelope, style: ChartStyle): Promise<ZipFile[]>` in `components/reading/chart-images.ts`; `BaziImage.svelte` (props `{ envelope }`).

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/chart-images.browser.test.ts`:

```ts
import '@fontsource-variable/noto-serif-sc';
import '@fontsource-variable/ysabeau';
import '@fontsource-variable/ysabeau-sc';
import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT, WINDOW } from '../../lib/chart/testing';
import BaziImage from './BaziImage.svelte';
import { chartImages } from './chart-images';

describe("the BaZi chart's image", () => {
  it('draws the four pillars, hour to year, with the day master named and each pillar in its characters', async () => {
    const { container } = await render(BaziImage, { envelope: EXACT });
    expect([...container.querySelectorAll('[data-pillar]')].map((n) => n.getAttribute('data-pillar'))).toEqual([
      'hour',
      'day',
      'month',
      'year',
    ]);
    await expect.element(page.getByText('day master')).toBeInTheDocument();
    expect(container.querySelector('[data-pillar="day"]')?.textContent).toContain('庚');
  });

  it('says the hour pillar needs an exact birth time when the time is unknown', async () => {
    const { container } = await render(BaziImage, { envelope: WINDOW });
    expect(container.querySelector('[data-pillar="hour"]')?.textContent).toContain('needs an exact birth time');
  });
});

describe("the download's chart images", () => {
  it('draws the three charts as PNGs at twice their size: the bodygraph, the D1 in the chosen style, the pillars', async () => {
    const images = await chartImages(EXACT, 'south');
    const sizes = await Promise.all(
      images.map(async (image) => {
        const bitmap = await createImageBitmap(new Blob([new Uint8Array(image.bytes)], { type: 'image/png' }));
        return [image.name, bitmap.width, bitmap.height];
      }),
    );
    expect(sizes).toEqual([
      ['human-design.png', 1040, 1120],
      ['jyotish.png', 960, 960],
      ['bazi.png', 1280, 720],
    ]);
  });

  it('draws the Jyotish chart in the style the visitor chose', async () => {
    const [south, north] = await Promise.all([chartImages(EXACT, 'south'), chartImages(EXACT, 'north')]);
    const bytes = (images: typeof south) => images.find((i) => i.name === 'jyotish.png')?.bytes ?? new Uint8Array();
    expect(bytes(south).length).toBeGreaterThan(1000);
    expect(bytes(south)).not.toEqual(bytes(north));
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/chart-images.browser.test.ts`
Expected: FAIL: the modules' import.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/BaziImage.svelte`:

```svelte
<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import { BRANCHES, type PillarName, STEMS, TEN_GOD_NAMES } from '../../lib/chart/names';

/**
 * The BaZi chart for the download's image (spec §3.3): the four pillars as the chart page draws them, hour to year,
 * the day master's named and lit, each with its characters, their sounds, its element and animal and hidden stems.
 * The chart page's figure is HTML, which an image can't carry, so this draws the same pillars in SVG.
 */
type Props = { envelope: ChartEnvelope };
let { envelope }: Props = $props();

const ORDER: readonly PillarName[] = ['hour', 'day', 'month', 'year'];
const x = (i: number): number => 40 + i * 150;
</script>

<svg viewBox="0 0 640 360" width="640" height="360" role="img" aria-label="The four pillars">
  {#each ORDER as name, i (name)}
    {@const p = envelope.bazi.pillars[name]}
    <g data-pillar={name}>
      <rect class="frame" class:master={name === 'day'} class:unknown={!p} x={x(i)} y="20" width="130" height="320" rx="4"></rect>
      <text class="col" x={x(i) + 65} y="52">{name}</text>
      {#if p}
        <text class="god" x={x(i) + 65} y="80">
          {name === 'day' ? 'day master' : p.tenGod ? TEN_GOD_NAMES[p.tenGod].english.toLowerCase() : ''}
        </text>
        <text class="hanzi" class:master={name === 'day'} x={x(i) + 65} y="150" lang="zh-Hans">{STEMS[p.stem].han}</text>
        <text class="hanzi" x={x(i) + 65} y="215" lang="zh-Hans">{BRANCHES[p.branch].han}</text>
        <text class="gloss" x={x(i) + 65} y="258">{STEMS[p.stem].pinyin} {BRANCHES[p.branch].pinyin}</text>
        <text class="gloss" x={x(i) + 65} y="282">{p.element} · {BRANCHES[p.branch].animal.toLowerCase()}</text>
        <text class="hidden-stems" x={x(i) + 65} y="318" lang="zh-Hans">{p.hidden.map((h) => STEMS[h.stem].han).join(' ')}</text>
      {:else}
        <text class="needs"><tspan x={x(i) + 65} y="170">needs an exact</tspan>{' '}<tspan x={x(i) + 65} y="192">birth time</tspan></text>
      {/if}
    </g>
  {/each}
</svg>

<style>
  svg {
    display: block;
  }

  .frame {
    fill: none;
    stroke: var(--ink-4);
    stroke-width: 1px;
  }

  .frame.master {
    fill: var(--arc);
    fill-opacity: 0.05;
    stroke: var(--arc);
    stroke-opacity: 0.6;
  }

  .frame.unknown {
    stroke-dasharray: 3 4;
  }

  text {
    text-anchor: middle;
  }

  .col {
    font-family: var(--face-caps);
    font-size: 14px;
    letter-spacing: 0.14em;
    fill: var(--ink-3);
  }

  .god,
  .needs {
    font-family: var(--face);
    font-size: 15px;
    font-style: italic;
    fill: var(--ink-2);
  }

  .hanzi {
    font-family: var(--face-han);
    font-size: 52px;
    font-weight: 500;
    fill: var(--ink);
  }

  .hanzi.master {
    fill: var(--arc);
  }

  .gloss {
    font-family: var(--face);
    font-size: 15px;
    fill: var(--ink-2);
  }

  .hidden-stems {
    font-family: var(--face-han);
    font-size: 18px;
    fill: var(--ink-3);
  }
</style>
```

`apps/web/src/components/reading/chart-images.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import { type Component, flushSync, mount, unmount } from 'svelte';
import type { ChartStyle } from '../../lib/chart/rasi-geometry';
import type { ZipFile } from '../../lib/reading/zip';
import Bodygraph from '../chart/Bodygraph.svelte';
import RasiChart from '../chart/RasiChart.svelte';
import BaziImage from './BaziImage.svelte';
import { frozenSvg, svgPng } from './chart-image';

/** The night ground the charts are drawn on, as on the page. */
const NIGHT = '#03050b';
const SCALE = 2;
const ignore = (): void => {};

/** One chart drawn off the screen, at its own size, and saved as a PNG of its figure. */
async function imageOf<Props extends Record<string, unknown>>(
  component: Component<Props>,
  props: Props,
  name: string,
): Promise<ZipFile> {
  const host = document.body.appendChild(document.createElement('div'));
  host.style.cssText = 'position: fixed; top: 0; left: -10000px; width: 640px';
  host.setAttribute('aria-hidden', 'true');
  const app = mount(component, { target: host, props });
  try {
    flushSync();
    const svg = host.querySelector('svg');
    if (!svg) throw new Error(`the ${name} chart drew nothing to save`);
    const [, , width = 0, height = 0] = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
    const png = await svgPng(await frozenSvg(svg, NIGHT), { width, height, scale: SCALE });
    return { name, bytes: new Uint8Array(await png.arrayBuffer()) };
  } finally {
    void unmount(app);
    host.remove();
  }
}

/**
 * The download's three chart images (spec §3.3): the bodygraph, the D1 in the visitor's chosen style, and the four
 * pillars, each drawn from the chart page's own figures (BaZi's from an SVG of the same pillars), with its fonts.
 */
export async function chartImages(envelope: ChartEnvelope, style: ChartStyle): Promise<ZipFile[]> {
  const shared = { envelope, selected: 'sun' as const, phone: false, still: true, onselect: ignore };
  return [
    await imageOf(Bodygraph, shared, 'human-design.png'),
    await imageOf(RasiChart, { ...shared, varga: 'd1' as const, style }, 'jyotish.png'),
    await imageOf(BaziImage, { envelope }, 'bazi.png'),
  ];
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/chart-images.browser.test.ts`
Expected: PASS on Chromium and WebKit. (8 tests in this run, on Chromium and WebKit)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/BaziImage.svelte apps/web/src/components/reading/chart-images.browser.test.ts apps/web/src/components/reading/chart-images.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/BaziImage.svelte apps/web/src/components/reading/chart-images.browser.test.ts apps/web/src/components/reading/chart-images.ts
git commit -m "feat(web): the download's three chart images, drawn from the chart page's figures" -m "The bodygraph, the D1 in the visitor's chosen style, and the four pillars, each mounted off the screen, frozen with its fonts and saved as a PNG at twice its size. The chart page's BaZi figure is HTML, which an image cannot carry, so the pillars are drawn again in SVG." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 5: Download in the menu

"Download" saves `yuhd-reading-<label>-<date>.zip` with `prompt.md` and the three images, and "copying or downloading saves the request as waiting (§6.1) and opens the paste box" (spec §3.3; the paste box stands open under the menu, and a waiting prompt is what it answers). `downloadName` makes the file name from the profile's display name and the visitor's today: the label's own letters and digits, accents and other scripts kept, joined by hyphens, so no label can make the name a path. `readingZip` puts `prompt.md` and Task 4's images in Task 1's zip. The menu's Download sits after the three chat links, quiet as they are; while the charts are drawn it waits and the status line says so, and if they can't be drawn it says Copy prompt still works. The page makes the prompt as Copy prompt does (the two now share `promptFor` and `keepWaiting`), reads the Jyotish style last chosen on `/chart` from the store, hands the file to the browser through `saveBlob` (the `.yuhd` export's `saveFile` now calls it), and only then keeps the request waiting: a download that never reached the visitor leaves nothing waiting (a page test takes the canvas away: the page says so, hands over no file and keeps nothing waiting). `unzipped` (test helpers) reads a stored zip back through its central directory for the page test and the e2e test, which unzips the real download on the built site under the real headers and expects no CSP violation. The images of a real download were checked by eye in Chromium and WebKit before this task was written up.

**Files:**
- Create: `apps/web/src/components/reading/reading-zip.ts`
- Create: `apps/web/src/lib/reading/download.ts`
- Modify: `apps/web/src/components/reading/Menu.svelte`
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Modify: `apps/web/src/lib/storage/yuhd-file.ts`
- Test: `apps/web/e2e/reading.spec.ts`, `apps/web/src/components/reading/Menu.browser.test.ts`, `apps/web/src/components/reading/ReadingPage.browser.test.ts`, `apps/web/src/lib/reading/download.test.ts`, `apps/web/src/lib/reading/testing.ts`

**Interfaces:**
- Consumes: `zipFiles` (Task 1, now `Uint8Array<ArrayBuffer>`, which a `Blob` takes); `chartImages` (Task 4).
- Produces: `downloadName(label, date)` in `lib/reading/download.ts`; `readingZip(prompt, envelope, style, made)` in `components/reading/reading-zip.ts`; `saveBlob(name, file)` in `lib/storage/yuhd-file.ts`; `unzipped(zip)` in `lib/reading/testing.ts`; the menu's `ondownload` prop and the page's `download` prop.

- [ ] **Step 1: Write the failing tests**

`apps/web/e2e/reading.spec.ts` (apply this change):

```diff
diff --git a/apps/web/e2e/reading.spec.ts b/apps/web/e2e/reading.spec.ts
index bc3dc03..31c6470 100644
--- a/apps/web/e2e/reading.spec.ts
+++ b/apps/web/e2e/reading.spec.ts
@@ -1,5 +1,6 @@
+import { readFile } from 'node:fs/promises';
 import { expect, type Page, test } from '@playwright/test';
-import { readingOf } from '../src/lib/reading/testing';
+import { readingOf, unzipped } from '../src/lib/reading/testing';
 import {
   cspTest,
   enterBirth,
@@ -51,6 +52,27 @@ test('copy a prompt, paste the reading back with its tags checked, and keep it',
   await expect(page.getByRole('heading', { level: 1, name: 'For you' })).toBeVisible();
 });
 
+cspTest('download the prompt with the three charts, under the real headers', async ({ page, cspViolations }) => {
+  // #given the seeded profile with no reading
+  await seedProfile(page);
+  await page.goto(`/reading#${SEED_ID}`);
+  const download = page.getByRole('button', { name: 'Download' });
+  await expect(download).toBeEnabled(ENGINE);
+  // #when the prompt is downloaded
+  const [file] = await Promise.all([page.waitForEvent('download', ENGINE), download.click()]);
+  await expect(page.getByText(/^Saved\. Paste prompt\.md/)).toBeVisible();
+  // #then the zip, named for the profile and the day, holds the prompt and three PNGs, drawn with no CSP violation
+  const files = unzipped(new Uint8Array(await readFile(await file.path())));
+  const isPng = (bytes: Uint8Array | undefined) => [0x89, 0x50, 0x4e, 0x47].every((b, i) => bytes?.[i] === b);
+  expect([
+    /^yuhd-reading-tokyo-test-\d{4}-\d{2}-\d{2}\.zip$/.test(file.suggestedFilename()),
+    [...files.keys()],
+    new TextDecoder().decode(files.get('prompt.md')).startsWith('# A reading of one birth moment'),
+    ['human-design.png', 'jyotish.png', 'bazi.png'].every((name) => isPng(files.get(name))),
+    cspViolations,
+  ]).toEqual([true, ['prompt.md', 'human-design.png', 'jyotish.png', 'bazi.png'], true, true, []]);
+});
+
 test("a note's link opens the chart with its placement lit", async ({ page }) => {
   await seedKept(page);
   await page.goto(`/reading#${SEED_ID}`);
```

`apps/web/src/components/reading/Menu.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/Menu.browser.test.ts b/apps/web/src/components/reading/Menu.browser.test.ts
index 2f505f4..a50c344 100644
--- a/apps/web/src/components/reading/Menu.browser.test.ts
+++ b/apps/web/src/components/reading/Menu.browser.test.ts
@@ -13,10 +13,13 @@ type Over = Partial<{
   ready: boolean;
   quiet: boolean;
   copied: boolean;
+  downloaded: boolean;
+  ondownload: (request: ReadingRequest) => Promise<boolean>;
 }>;
 
 async function open(over: Over = {}) {
   const oncopy = vi.fn(async (_request: ReadingRequest) => ({ copied: over.copied ?? true, prompt: '# The prompt' }));
+  const ondownload = vi.fn(over.ondownload ?? (async (_request: ReadingRequest) => over.downloaded ?? true));
   const rendered = await render(Menu, {
     child: over.child ?? false,
     age: over.child ? 9 : 35,
@@ -25,8 +28,9 @@ async function open(over: Over = {}) {
     ready: over.ready ?? true,
     quiet: over.quiet ?? false,
     oncopy,
+    ondownload,
   });
-  return { ...rendered, oncopy };
+  return { ...rendered, oncopy, ondownload };
 }
 
 const tick = (name: string) => page.getByRole('button', { name: new RegExp(`^${name}`) });
@@ -105,6 +109,42 @@ describe('the menu', () => {
       .toHaveValue('# The prompt');
   });
 
+  it('downloads the prompt and the charts for what was chosen, and says what to do with them', async () => {
+    // #given a question chosen
+    const { ondownload } = await open();
+    await tick('Your gifts').click();
+    // #when the prompt is downloaded
+    await page.getByRole('button', { name: 'Download' }).click();
+    // #then the request goes as chosen, and the page says to paste prompt.md into a chat
+    expect(ondownload).toHaveBeenCalledWith({ ticks: ['gifts'], voice: 'gentle', question: '', child: false });
+    await expect.element(page.getByRole('status')).toMatchTextContent('Saved. Paste prompt.md into a chat');
+  });
+
+  it('holds Download while the charts are drawn, and says so', async () => {
+    // #given a download whose charts are still being drawn
+    let finish: (saved: boolean) => void = () => {};
+    await open({ ondownload: () => new Promise<boolean>((resolve) => (finish = resolve)) });
+    // #when it is asked for
+    await page.getByRole('button', { name: 'Download' }).click();
+    // #then Download waits, and the page says why
+    await expect.element(page.getByRole('button', { name: 'Download' })).toBeDisabled();
+    await expect.element(page.getByRole('status')).toMatchTextContent('Drawing your charts for the download');
+    finish(true);
+  });
+
+  it("says so when this browser couldn't draw the charts for the download", async () => {
+    await open({ downloaded: false });
+    await page.getByRole('button', { name: 'Download' }).click();
+    await expect
+      .element(page.getByRole('status'))
+      .toMatchTextContent("This browser couldn't draw the charts for the download. Copy prompt still works.");
+  });
+
+  it('waits for the charts before it can download', async () => {
+    await open({ ready: false });
+    await expect.element(page.getByRole('button', { name: 'Download' })).toBeDisabled();
+  });
+
   it('waits for the charts before it can copy', async () => {
     await open({ ready: false });
     await expect.element(page.getByRole('button', { name: 'Copy prompt' })).toBeDisabled();
@@ -148,6 +188,7 @@ describe('the menu', () => {
       ready: true,
       quiet: false,
       oncopy: vi.fn(),
+      ondownload: vi.fn(),
       facts,
     });
     const reads = () => page.getByRole('list', { name: 'What it will read' });
@@ -181,6 +222,7 @@ describe('the menu', () => {
         ready: true,
         quiet: false,
         oncopy: vi.fn(),
+        ondownload: vi.fn(),
         facts,
       },
     });
```

`apps/web/src/components/reading/ReadingPage.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.browser.test.ts b/apps/web/src/components/reading/ReadingPage.browser.test.ts
index a587415..2a99b1d 100644
--- a/apps/web/src/components/reading/ReadingPage.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.browser.test.ts
@@ -16,9 +16,10 @@ import {
 } from '../../lib/chart/testing';
 import { readingIds } from '../../lib/reading/citations';
 import type { ReadingRecord } from '../../lib/reading/record';
-import { readingOf } from '../../lib/reading/testing';
+import { readingOf, unzipped } from '../../lib/reading/testing';
 import { announce } from '../../lib/storage/device';
 import type { Profile, ProfileStore } from '../../lib/storage/profiles';
+import { chartImages } from './chart-images';
 import ReadingPage from './ReadingPage.svelte';
 
 const IDS = readingIds(EXACT, TIMING);
@@ -37,6 +38,7 @@ async function openPage(
   for (const reading of options.readings ?? []) await store.putReading(reading);
   const engine = options.engine ?? fakeEngine();
   const copied: string[] = [];
+  const downloads: { name: string; file: Blob }[] = [];
   const printPage = vi.fn();
   const navigate = vi.fn();
   await render(ReadingPage, {
@@ -52,9 +54,12 @@ async function openPage(
     },
     printPage,
     navigate,
+    download: (name: string, file: Blob) => {
+      downloads.push({ name, file });
+    },
     timeZone: 'UTC',
   });
-  return { store, engine, copied, printPage, navigate };
+  return { store, engine, copied, downloads, printPage, navigate };
 }
 
 const kept = (profile: Profile, title: string, createdAt: string) =>
@@ -67,6 +72,10 @@ const kept = (profile: Profile, title: string, createdAt: string) =>
   });
 const menuHeading = () => page.getByRole('heading', { level: 1, name: 'A new reading' });
 const copyButton = () => page.getByRole('button', { name: 'Copy prompt' });
+const downloadButton = () => page.getByRole('button', { name: 'Download' });
+/** Drawing the three charts takes a moment longer than a page's other answers. */
+const DRAWN = { timeout: 15_000 };
+const filesOf = async (file: Blob | undefined) => unzipped(new Uint8Array(await (file ?? new Blob()).arrayBuffer()));
 
 describe('the reading page', () => {
   it('opens on the menu for a profile with no reading, and keeps a copied prompt waiting for its reading', async () => {
@@ -89,6 +98,65 @@ describe('the reading page', () => {
     ]).toEqual([true, 'waiting', ['gifts'], copied[0]]);
   });
 
+  it('downloads the prompt and the three charts, named for the profile and today, and keeps the prompt waiting', async () => {
+    // #given a profile with no reading
+    const profile = profileOf(EXACT);
+    const { store, downloads } = await openPage(profile);
+    // #when a question is chosen and the prompt downloaded, once the charts are worked out
+    await page.getByRole('button', { name: /^Your gifts/ }).click();
+    await expect.element(downloadButton()).toBeEnabled();
+    await downloadButton().click();
+    await expect.element(page.getByText(/^Saved\. Paste prompt\.md/), DRAWN).toBeVisible();
+    // #then the zip holds the prompt that now waits on the device for its reading, and the three charts
+    const files = await filesOf(downloads[0]?.file);
+    const [waiting] = await store.readings(profile.id);
+    expect([
+      downloads[0]?.name,
+      [...files.keys()],
+      new TextDecoder().decode(files.get('prompt.md')),
+      waiting?.state,
+      waiting?.request?.ticks,
+    ]).toEqual([
+      'yuhd-reading-tokyo-test-2026-12-18.zip',
+      ['prompt.md', 'human-design.png', 'jyotish.png', 'bazi.png'],
+      waiting?.prompt,
+      'waiting',
+      ['gifts'],
+    ]);
+  });
+
+  it("says so, and keeps nothing waiting, when this browser can't draw the charts for the download", async () => {
+    // #given a browser that gives the page no canvas to draw on
+    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => null);
+    try {
+      const profile = profileOf(EXACT);
+      const { store, downloads } = await openPage(profile);
+      await expect.element(downloadButton()).toBeEnabled();
+      // #when the prompt is downloaded
+      await downloadButton().click();
+      // #then the page says so, hands over no file, and keeps no prompt waiting
+      await expect.element(page.getByText(/^This browser couldn't draw the charts/), DRAWN).toBeVisible();
+      expect([downloads.length, (await store.readings(profile.id)).length]).toEqual([0, 0]);
+    } finally {
+      getContext.mockRestore();
+    }
+  });
+
+  it('draws the Jyotish chart in the style chosen on the chart page', async () => {
+    // #given the North Indian style, chosen on the chart page
+    const profile = profileOf(EXACT);
+    const store = await storeWith([profile]);
+    await store.setSetting('jyotishStyle', 'north');
+    const { downloads } = await openPage(profile, { store });
+    // #when the prompt is downloaded
+    await expect.element(downloadButton()).toBeEnabled();
+    await downloadButton().click();
+    await expect.element(page.getByText(/^Saved\./), DRAWN).toBeVisible();
+    // #then its Jyotish image is the North Indian chart
+    const north = (await chartImages(EXACT, 'north')).find((image) => image.name === 'jyotish.png');
+    expect((await filesOf(downloads[0]?.file)).get('jyotish.png')).toEqual(north?.bytes);
+  });
+
   it('opens on the latest kept reading, and opens an earlier one from the contents', async () => {
     const profile = profileOf(EXACT);
     await openPage(profile, {
```

`apps/web/src/lib/reading/download.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { downloadName } from './download.ts';

describe('downloadName', () => {
  it("names the download for the profile and the day, as spec 3.3's yuhd-reading-<label>-<date>.zip", () => {
    expect(downloadName('Kyoto test', '2026-12-22')).toBe('yuhd-reading-kyoto-test-2026-12-22.zip');
  });

  it("keeps a label's own letters, accents and scripts included", () => {
    expect(downloadName('Zoë, 1990', '2026-12-22')).toBe('yuhd-reading-zoë-1990-2026-12-22.zip');
  });

  it('keeps no slashes or dots from a label, so the name stays one file', () => {
    expect(downloadName('../../etc/passwd', '2026-12-22')).toBe('yuhd-reading-etc-passwd-2026-12-22.zip');
  });

  it('falls back to "chart" when a label has no letters or digits', () => {
    expect(downloadName(' — ', '2026-12-22')).toBe('yuhd-reading-chart-2026-12-22.zip');
  });
});
```

`apps/web/src/lib/reading/testing.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/testing.ts b/apps/web/src/lib/reading/testing.ts
index 4111a19..9a56388 100644
--- a/apps/web/src/lib/reading/testing.ts
+++ b/apps/web/src/lib/reading/testing.ts
@@ -24,3 +24,22 @@ export function readingOf(over: Partial<ReadingRecord> & Pick<ReadingRecord, 'pr
     ...over,
   };
 }
+
+/** A stored `.zip`'s files by name, found through its central directory as strict readers find them; for tests. */
+export function unzipped(zip: Uint8Array): Map<string, Uint8Array> {
+  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
+  const end = zip.byteLength - 22;
+  if (view.getUint32(end, true) !== 0x06054b50) throw new Error('not a zip: no end record where one should be');
+  const files = new Map<string, Uint8Array>();
+  let at = view.getUint32(end + 16, true);
+  for (let i = 0; i < view.getUint16(end + 10, true); i += 1) {
+    if (view.getUint32(at, true) !== 0x02014b50) throw new Error(`not a zip: no directory record at byte ${at}`);
+    const size = view.getUint32(at + 20, true);
+    const nameLength = view.getUint16(at + 28, true);
+    const local = view.getUint32(at + 42, true);
+    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
+    files.set(new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nameLength)), zip.subarray(start, start + size));
+    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
+  }
+  return files;
+}
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/download.test.ts src/components/reading/Menu.browser.test.ts src/components/reading/ReadingPage.browser.test.ts && pnpm build && pnpm exec playwright test e2e/reading.spec.ts -g "download the prompt"`
Expected: FAIL: "Cannot find module './download.ts'"; the menu's and the page's Download tests time out finding the button.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/Menu.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/Menu.svelte b/apps/web/src/components/reading/Menu.svelte
index b21f97f..f432287 100644
--- a/apps/web/src/components/reading/Menu.svelte
+++ b/apps/web/src/components/reading/Menu.svelte
@@ -24,6 +24,7 @@ const CHAT_APPS = [
 /**
  * A new reading (spec §3.2 and §3.3): the core line, up to three questions, one of the visitor's own and a voice, then
  * the copy path. Copy prompt is the page's one Ember until a pasted reading waits to be kept; then it turns quiet.
+ * Download saves the prompt with the three charts' images, for a chat that takes pictures.
  */
 type Props = {
   child: boolean;
@@ -37,18 +38,32 @@ type Props = {
   quiet: boolean;
   /** Makes the prompt for the request and copies it; `copied` is false when the browser refused the clipboard. */
   oncopy: (request: ReadingRequest) => Promise<{ copied: boolean; prompt: string }>;
+  /** Makes the prompt for the request and saves it with the chart images; false when the images couldn't be drawn. */
+  ondownload: (request: ReadingRequest) => Promise<boolean>;
   /** Today's chart as the prompt words it, for what the chosen questions will read. */
   facts?: ReadonlyMap<string, readonly PromptFact[]>;
   /** The chosen questions, bound so the page's sky band can light what they read. */
   ticks?: TickId[];
 };
-let { child, age, rough, returning, ready, quiet, oncopy, facts = new Map(), ticks = $bindable([]) }: Props = $props();
+let {
+  child,
+  age,
+  rough,
+  returning,
+  ready,
+  quiet,
+  oncopy,
+  ondownload,
+  facts = new Map(),
+  ticks = $bindable([]),
+}: Props = $props();
 const uid = $props.id();
 
 let voice = $state<Voice>('gentle');
 let question = $state('');
 let status = $state('');
 let byHand = $state<string | null>(null);
+let drawing = $state(false);
 let manual = $state<HTMLTextAreaElement | null>(null);
 
 const menu = $derived(ticksFor(child));
@@ -68,8 +83,10 @@ function toggle(id: TickId): void {
   else if (!full) ticks = [...ticks, id];
 }
 
+const request = (): ReadingRequest => ({ ticks: [...ticks], voice, question: question.trim(), child });
+
 async function copy(): Promise<void> {
-  const made = await oncopy({ ticks: [...ticks], voice, question: question.trim(), child });
+  const made = await oncopy(request());
   byHand = made.copied ? null : made.prompt;
   status = made.copied
     ? 'Copied. Paste it into a chat, then bring the reading back here.'
@@ -79,6 +96,16 @@ async function copy(): Promise<void> {
     manual?.select();
   }
 }
+
+async function download(): Promise<void> {
+  drawing = true;
+  status = 'Drawing your charts for the download…';
+  const saved = await ondownload(request());
+  drawing = false;
+  status = saved
+    ? 'Saved. Paste prompt.md into a chat, with the images if it takes them, then bring the reading back here.'
+    : "This browser couldn't draw the charts for the download. Copy prompt still works.";
+}
 </script>
 
 <h1 tabindex="-1">A new reading</h1>
@@ -163,6 +190,7 @@ async function copy(): Promise<void> {
           </svg><span class="visually-hidden"> (opens in a new tab)</span></a
         >
       {/each}
+      <button type="button" class="quiet" disabled={!ready || drawing} onclick={() => void download()}>Download</button>
     </span>
   </div>
   <p class="copied" role="status">{ready ? status : 'Working out your charts first…'}</p>
@@ -394,6 +422,12 @@ async function copy(): Promise<void> {
     text-decoration-color: var(--arc);
   }
 
+  .quiet:disabled {
+    opacity: 0.55;
+    cursor: progress;
+    text-decoration-color: currentcolor;
+  }
+
   button.quiet {
     font-size: 19px;
     color: var(--ink-2);
@@ -407,6 +441,10 @@ async function copy(): Promise<void> {
     color: var(--ink-2);
   }
 
+  .chats button.quiet {
+    font-size: inherit;
+  }
+
   .chats a {
     display: inline-flex;
     gap: 6px;
```

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index e5e5dc2..5c1b072 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -14,6 +14,7 @@ import { bandOf, citedBodies, movingBodies } from '../../lib/reading/band';
 import { bookOf, citationsOf, pageTitles } from '../../lib/reading/book';
 import { checkCitations, countCitations, readingIds } from '../../lib/reading/citations';
 import { constellationOf } from '../../lib/reading/constellation';
+import { downloadName } from '../../lib/reading/download';
 import { chartLight, type Frontis, frontispieces } from '../../lib/reading/frontis';
 import { parseReading } from '../../lib/reading/markdown';
 import { ageOn, CHILD_UNDER, localDate, type ReadingRequest, type TickId, VOICES } from '../../lib/reading/menu';
@@ -41,6 +42,7 @@ import {
   type Profile,
   type ProfileStore,
 } from '../../lib/storage/profiles';
+import { saveBlob } from '../../lib/storage/yuhd-file';
 import EngineFailure from '../chart/EngineFailure.svelte';
 import Gather from '../chart/Gather.svelte';
 import BackMatter from './BackMatter.svelte';
@@ -59,6 +61,7 @@ import ReadingBook from './ReadingBook.svelte';
 import ReadingBraid from './ReadingBraid.svelte';
 import ReadingConstellation from './ReadingConstellation.svelte';
 import ReadingThreads from './ReadingThreads.svelte';
+import { readingZip } from './reading-zip';
 
 /**
  * `/reading#<profile-id>` (spec §3): a profile's readings as a book, a new reading's menu and copy path, and paste-back.
@@ -76,6 +79,8 @@ type Props = {
   copyText?: (text: string) => Promise<void>;
   printPage?: () => void;
   navigate?: (url: string) => void;
+  /** Hands a file to the browser as a download. */
+  download?: (name: string, file: Blob) => void;
   /** The visitor's time zone: the prompt's dates and today are theirs. */
   timeZone?: string;
 };
@@ -101,6 +106,7 @@ let {
   copyText = (text: string) => navigator.clipboard.writeText(text),
   printPage = () => print(),
   navigate = (url: string) => location.assign(url),
+  download = saveBlob,
   timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
 }: Props = $props();
 
@@ -397,30 +403,55 @@ function made(): PromptMade | null {
   return { profile, envelope, timing, ids: [...here], today, now: now() };
 }
 
-async function copy(request: ReadingRequest): Promise<{ copied: boolean; prompt: string }> {
-  const from = made();
-  if (!from || !profile) return { copied: false, prompt: '' };
-  const prompt = buildPrompt({
+function promptFor(owner: Profile, from: PromptMade, request: ReadingRequest): string {
+  return buildPrompt({
     envelope: from.envelope,
     timing: from.timing,
     request,
     age,
     today,
     timeZone,
-    conventions: profile.conventions,
+    conventions: owner.conventions,
     returning: kept.length > 0,
   });
+}
+
+/** Copying or downloading saves the request as waiting (spec §3.3); the same prompt again keeps the one that waits. */
+async function keepWaiting(from: PromptMade, request: ReadingRequest, prompt: string): Promise<void> {
+  if (waiting[0]?.prompt !== prompt) await save(waitingRecord(from, request, prompt));
+}
+
+async function copy(request: ReadingRequest): Promise<{ copied: boolean; prompt: string }> {
+  const from = made();
+  if (!from || !profile) return { copied: false, prompt: '' };
+  const prompt = promptFor(profile, from, request);
   let copied = true;
   try {
     await copyText(prompt);
   } catch {
     copied = false;
   }
-  // Copying the same prompt again keeps the one already waiting for its reading.
-  if (waiting[0]?.prompt !== prompt) await save(waitingRecord(from, request, prompt));
+  await keepWaiting(from, request, prompt);
   return { copied, prompt };
 }
 
+/** Saves the prompt with the three chart images, the Jyotish chart in the style last chosen on the chart page. */
+async function downloadPrompt(request: ReadingRequest): Promise<boolean> {
+  const from = made();
+  if (!from || !profile) return false;
+  const name = downloadName(displayName(profile), today);
+  const prompt = promptFor(profile, from, request);
+  try {
+    const style = (await store?.setting('jyotishStyle')) ?? 'south';
+    download(name, await readingZip(prompt, from.envelope, style, now()));
+  } catch (error) {
+    console.error('yuhd: the download could not be made', error);
+    return false;
+  }
+  await keepWaiting(from, request, prompt);
+  return true;
+}
+
 function checkFor(text: string, answering: ReadingRecord | null): CheckedPaste {
   const ids = answering?.ids ? new Set(answering.ids) : ready ? here : null;
   if (!ids) return { ok: false, problem: 'Working out your charts first. Try again in a moment.' };
@@ -656,6 +687,7 @@ onMount(() => {
             {ready}
             quiet={pasted}
             oncopy={copy}
+            ondownload={downloadPrompt}
             facts={chartFacts}
             bind:ticks={menuTicks}
           />
```

`apps/web/src/components/reading/reading-zip.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import type { ChartStyle } from '../../lib/chart/rasi-geometry';
import { zipFiles } from '../../lib/reading/zip';
import { chartImages } from './chart-images';

/** The copy path's Download (spec §3.3): the prompt as `prompt.md` and the three chart images, in one `.zip`. */
export async function readingZip(
  prompt: string,
  envelope: ChartEnvelope,
  style: ChartStyle,
  made: Date,
): Promise<Blob> {
  const files = [
    { name: 'prompt.md', bytes: new TextEncoder().encode(prompt) },
    ...(await chartImages(envelope, style)),
  ];
  return new Blob([zipFiles(files, made)], { type: 'application/zip' });
}
```

`apps/web/src/lib/reading/download.ts`:

```ts
/**
 * The copy path's download's file name (spec §3.3): `yuhd-reading-<label>-<date>.zip`. The label keeps its own letters
 * and digits, accents and other scripts included, joined by hyphens, so nothing in it can make the name a path.
 */
export function downloadName(label: string, date: string): string {
  const words = label
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return `yuhd-reading-${words || 'chart'}-${date}.zip`;
}
```

`apps/web/src/lib/storage/yuhd-file.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/storage/yuhd-file.ts b/apps/web/src/lib/storage/yuhd-file.ts
index c744eca..e54d1e3 100644
--- a/apps/web/src/lib/storage/yuhd-file.ts
+++ b/apps/web/src/lib/storage/yuhd-file.ts
@@ -123,14 +123,19 @@ export function exportFileName(now: Date): string {
   return `yuhd-${now.toISOString().slice(0, 10)}.yuhd`;
 }
 
-/** Hands the text to the browser as a file download under this name. */
-export function saveFile(name: string, text: string): void {
-  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
+/** Hands the file to the browser as a download under this name. */
+export function saveBlob(name: string, file: Blob): void {
+  const url = URL.createObjectURL(file);
   const link = Object.assign(document.createElement('a'), { href: url, download: name });
   link.click();
   setTimeout(() => URL.revokeObjectURL(url), 1000);
 }
 
+/** Hands the text to the browser as a file download under this name. */
+export function saveFile(name: string, text: string): void {
+  saveBlob(name, new Blob([text], { type: 'application/json' }));
+}
+
 const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
 const isString = (v: unknown): v is string => typeof v === 'string';
 const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/download.test.ts src/components/reading/Menu.browser.test.ts src/components/reading/ReadingPage.browser.test.ts && pnpm build && pnpm exec playwright test e2e/reading.spec.ts -g "download the prompt"`
Expected: PASS, on all three e2e projects with no CSP violation. (116 tests in this run, then 3 e2e runs)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/e2e/reading.spec.ts apps/web/src/components/reading/Menu.browser.test.ts apps/web/src/components/reading/Menu.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/components/reading/reading-zip.ts apps/web/src/lib/reading/download.test.ts apps/web/src/lib/reading/download.ts apps/web/src/lib/reading/testing.ts apps/web/src/lib/storage/yuhd-file.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/e2e/reading.spec.ts apps/web/src/components/reading/Menu.browser.test.ts apps/web/src/components/reading/Menu.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/components/reading/reading-zip.ts apps/web/src/lib/reading/download.test.ts apps/web/src/lib/reading/download.ts apps/web/src/lib/reading/testing.ts apps/web/src/lib/storage/yuhd-file.ts
git commit -m "feat(web): Download saves the prompt with the three chart images" -m "The copy path's Download (spec 3.3) saves yuhd-reading-<label>-<date>.zip with prompt.md, the bodygraph, the D1 in the style last chosen on the chart page, and the four pillars. Like Copy prompt, it keeps the request waiting for its reading, once the file is handed over." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 6: The table reader's two edges

Plan 1b read a table as a list of its rows, so no word is lost (its ruling 8), and deferred two edges: "a lone delimiter row gives an empty list, and `||` is dropped." Both are rows with no words, which `tableRow` gives as `[]`. Inside a table they add nothing and pass, as before. With no table open they are not a table at all (CommonMark with tables reads a rule row with no header above it as text), so they fall through and are read as the text they were written as, and an empty list is never drawn. The open list remembers that a table's rows joined it (`table`); a table still joins a bullet list it follows, as before. The third test, a table's empty rows, passes before the change and guards the path it touches.

**Files:**
- Modify: `apps/web/src/lib/reading/markdown.ts`
- Test: `apps/web/src/lib/reading/markdown.test.ts`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: No new names: `parseReading` reads rows with no words outside a table as text.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/markdown.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/markdown.test.ts b/apps/web/src/lib/reading/markdown.test.ts
index db993a8..b6b3d53 100644
--- a/apps/web/src/lib/reading/markdown.test.ts
+++ b/apps/web/src/lib/reading/markdown.test.ts
@@ -126,6 +126,24 @@ describe('parseReading: blocks', () => {
     ]);
   });
 
+  it('reads a lone rule row, written with no table to sit under, as the words it is, not as an empty list', () => {
+    expect(read('Before\n\n| --- | --- |\n\nAfter')).toEqual([
+      { kind: 'paragraph', children: [t('Before')] },
+      { kind: 'paragraph', children: [t('| --- | --- |')] },
+      { kind: 'paragraph', children: [t('After')] },
+    ]);
+  });
+
+  it('keeps a line of two bars as it was written, outside a table', () => {
+    expect(read('A or B\n||\nC')).toEqual([{ kind: 'paragraph', children: [t('A or B || C')] }]);
+  });
+
+  it("passes over a table's empty rows, which hold no words", () => {
+    expect(read('| A | B |\n| --- | --- |\n|  |  |\n||\n| C | D |')).toEqual([
+      { kind: 'list', ordered: false, items: [[t('A · B')], [t('C · D')]] },
+    ]);
+  });
+
   it('gives nothing for nothing', () => {
     expect(read('')).toEqual([]);
     expect(read('\n  \n')).toEqual([]);
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/markdown.test.ts`
Expected: FAIL: the lone rule row (an empty list) and the two bars (dropped); the empty rows test passes.

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/markdown.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/markdown.ts b/apps/web/src/lib/reading/markdown.ts
index 3bf0d69..8d28687 100644
--- a/apps/web/src/lib/reading/markdown.ts
+++ b/apps/web/src/lib/reading/markdown.ts
@@ -21,7 +21,8 @@ type Special =
   | { kind: 'inner'; end: number; textStart: number; textEnd: number };
 type Marker = '*' | '_';
 /** A list being gathered; `gap` when a blank line followed its last item, so only another item continues it. */
-type OpenList = { ordered: boolean; start: number; items: string[]; gap: boolean };
+/** `table`: a table's rows have joined the list, so a row with no words under them is part of the table. */
+type OpenList = { ordered: boolean; start: number; items: string[]; gap: boolean; table?: boolean };
 type Open = { paragraph: string[]; quote: string[]; list: OpenList | null };
 
 const BULLET = /^[ \t]*[-*+][ \t]+(.*)$/;
@@ -222,7 +223,7 @@ function merged(nodes: readonly Inline[]): Inline[] {
   return out;
 }
 
-/** A table's row as its cells, empty for the rule under its header, null for any other line. */
+/** A table's row as its cells, empty for a row with no words (the rule under its header), null for any other line. */
 function tableRow(line: string): string[] | null {
   const row = line.trim();
   if (row.length < 2 || !row.startsWith('|') || !row.endsWith('|')) return null;
@@ -294,12 +295,15 @@ export function parseReading(text: string, ids: ReadonlySet<string>): Block[] {
       blocks.push({ kind: 'rule' });
       continue;
     }
-    // A table's rows become a list, each row's cells in one line: drawing tables is left to a later part.
+    // A table's rows become a list, each row's cells in one line: drawing tables is left to a later part. A row with
+    // no words passes inside a table; with no table to sit in, it stays the words it was written as.
     const cells = tableRow(line);
-    if (cells) {
+    if (cells && cells.length === 0 && open.list?.table) continue;
+    if (cells && cells.length > 0) {
       if (open.list?.ordered !== false) flush();
       open.list ??= { ordered: false, start: 1, items: [], gap: false };
-      if (cells.length > 0) open.list.items.push(cells.join(' · '));
+      open.list.items.push(cells.join(' · '));
+      open.list.table = true;
       continue;
     }
     const quoted = QUOTE.exec(line);
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/markdown.test.ts`
Expected: PASS. (36 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/lib/reading/markdown.test.ts apps/web/src/lib/reading/markdown.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/markdown.test.ts apps/web/src/lib/reading/markdown.ts
git commit -m "fix(web): a table row with no words stays the words it was outside a table" -m "A rule row with no header above it read as an empty list, and a line of two bars vanished. A row with no words now passes only inside a table; anywhere else it is read as the text it was written as." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 7: /reading follows the address after the #

Plan 1b deferred "/reading has no hashchange handler", and plan 1c's review ruled that it covers a second case: the skip link (`#reading-page`) replaces the `#<profile-id>`, so a reload after skipping opens the active profile, which may be another. `/chart` follows a change in place (its `reopen`); the reading page holds far more per profile (the chart, the year, the sky band's sky, the open reading and its day's sky, held readings, waiting prompts, a checked paste) and engine answers that can land late. Ruling: a `#` naming another profile loads the page afresh (`reload`), so nothing of one profile can carry into another's prompt; it is a rare move (an edited address, a link followed on the page), and a fresh load costs a moment. A `#` naming no profile leaves the page as it is and puts the open profile back in the address with `history.replaceState` (`replaceHash`), after the browser has already moved focus and scroll to the skip link's target. Both are props, as the page's other effects are, so the page tests follow a link by changing the address and dispatching `hashchange`; the e2e test follows the real skip link and edits the real address.

**Files:**
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Test: `apps/web/e2e/reading.spec.ts`, `apps/web/src/components/reading/ReadingPage.browser.test.ts`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: `ReadingPage`'s `reload` and `replaceHash` props; the page test harness's `follow(fragment)`.

- [ ] **Step 1: Write the failing tests**

`apps/web/e2e/reading.spec.ts` (apply this change):

```diff
diff --git a/apps/web/e2e/reading.spec.ts b/apps/web/e2e/reading.spec.ts
index 31c6470..a0f1a2f 100644
--- a/apps/web/e2e/reading.spec.ts
+++ b/apps/web/e2e/reading.spec.ts
@@ -73,6 +73,25 @@ cspTest('download the prompt with the three charts, under the real headers', asy
   ]).toEqual([true, ['prompt.md', 'human-design.png', 'jyotish.png', 'bazi.png'], true, true, []]);
 });
 
+test('the skip link keeps the profile in the address, and a # naming another profile opens it', async ({ page }) => {
+  // #given two profiles, the seeded one's readings open
+  await seedProfile(page);
+  await seedRoughProfile(page);
+  await page.goto(`/reading#${SEED_ID}`);
+  await expect(page.getByRole('heading', { level: 1, name: 'A new reading' })).toBeVisible();
+  // #when the skip link is followed
+  await page.getByRole('link', { name: 'Skip to the page' }).focus();
+  await page.keyboard.press('Enter');
+  // #then the address still names the profile
+  await expect(page).toHaveURL(new RegExp(`/reading#${SEED_ID}$`));
+  // #when the # is changed to the other profile's
+  await page.evaluate((id) => {
+    location.hash = id;
+  }, ROUGH_ID);
+  // #then that profile opens, its rough birth time noted
+  await expect(page.getByText('Your birth time is known only roughly')).toBeVisible();
+});
+
 test("a note's link opens the chart with its placement lit", async ({ page }) => {
   await seedKept(page);
   await page.goto(`/reading#${SEED_ID}`);
```

`apps/web/src/components/reading/ReadingPage.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.browser.test.ts b/apps/web/src/components/reading/ReadingPage.browser.test.ts
index 2a99b1d..c47539a 100644
--- a/apps/web/src/components/reading/ReadingPage.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.browser.test.ts
@@ -41,13 +41,21 @@ async function openPage(
   const downloads: { name: string; file: Blob }[] = [];
   const printPage = vi.fn();
   const navigate = vi.fn();
+  const reload = vi.fn();
+  const replaceHash = vi.fn();
+  let address = options.hash ?? `#${profile.id}`;
+  /** Follows a link that changes only the fragment, as the browser does: the address, then `hashchange`. */
+  const follow = (fragment: string): void => {
+    address = fragment;
+    window.dispatchEvent(new HashChangeEvent('hashchange'));
+  };
   await render(ReadingPage, {
     openStore: async () => store,
     engine,
     engineVersion: EXACT.engine.version,
     now: () => NOW,
     still: options.still ?? true,
-    hash: () => options.hash ?? `#${profile.id}`,
+    hash: () => address,
     afterLoad: async () => {},
     copyText: async (text: string) => {
       copied.push(text);
@@ -57,9 +65,11 @@ async function openPage(
     download: (name: string, file: Blob) => {
       downloads.push({ name, file });
     },
+    reload,
+    replaceHash,
     timeZone: 'UTC',
   });
-  return { store, engine, copied, downloads, printPage, navigate };
+  return { store, engine, copied, downloads, printPage, navigate, reload, replaceHash, follow };
 }
 
 const kept = (profile: Profile, title: string, createdAt: string) =>
@@ -157,6 +167,30 @@ describe('the reading page', () => {
     expect((await filesOf(downloads[0]?.file)).get('jyotish.png')).toEqual(north?.bytes);
   });
 
+  it('opens another profile named after the #, by loading afresh', async () => {
+    // #given one profile's readings open, and a second profile on the device
+    const first = profileOf(EXACT);
+    const second = { ...profileOf(WINDOW), id: crypto.randomUUID() };
+    const { reload, follow } = await openPage(first, { store: await storeWith([first, second]) });
+    await expect.element(menuHeading()).toBeVisible();
+    // #when a link names the second profile after the #
+    follow(`#${second.id}`);
+    // #then the page loads afresh to open it
+    await expect.poll(() => reload.mock.calls.length).toBe(1);
+  });
+
+  it('stays on the open profile when the # names none, as the skip link does, and keeps it in the address', async () => {
+    // #given a profile's readings open
+    const profile = profileOf(EXACT);
+    const { reload, replaceHash, follow } = await openPage(profile);
+    await expect.element(menuHeading()).toBeVisible();
+    // #when the skip link changes the # to the page's own
+    follow('#reading-page');
+    // #then nothing reloads, and the address names the profile again, so a reload or a shared link opens it
+    await expect.poll(() => replaceHash.mock.calls).toEqual([[`#${profile.id}`]]);
+    expect(reload).not.toHaveBeenCalled();
+  });
+
   it('opens on the latest kept reading, and opens an earlier one from the contents', async () => {
     const profile = profileOf(EXACT);
     await openPage(profile, {
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/ReadingPage.browser.test.ts && pnpm build && pnpm exec playwright test e2e/reading.spec.ts -g "skip link keeps"`
Expected: FAIL: the two page tests (no reload; no address put back); the build stops on the unknown props until the page has them, and with the old page the e2e test ends at `#reading-page`.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index 5c1b072..6700168 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -81,6 +81,9 @@ type Props = {
   navigate?: (url: string) => void;
   /** Hands a file to the browser as a download. */
   download?: (name: string, file: Blob) => void;
+  reload?: () => void;
+  /** Puts a fragment in the address without leaving the page or adding to its history. */
+  replaceHash?: (hash: string) => void;
   /** The visitor's time zone: the prompt's dates and today are theirs. */
   timeZone?: string;
 };
@@ -107,6 +110,8 @@ let {
   printPage = () => print(),
   navigate = (url: string) => location.assign(url),
   download = saveBlob,
+  reload = () => location.reload(),
+  replaceHash = (fragment: string) => history.replaceState(history.state, '', fragment),
   timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
 }: Props = $props();
 
@@ -541,7 +546,20 @@ $effect(() => {
   if (!visited.has(at)) visited = new Set([...visited, at]);
 });
 
+/**
+ * A link that changes only the fragment: one naming another profile loads the page afresh, so nothing of this
+ * profile's charts, readings or waiting prompts is carried over; one naming none (the skip link's) leaves the page
+ * as it is and puts the open profile back in the address, so a reload or a shared link still opens it.
+ */
+function reopen(): void {
+  if (forgotten || !profile) return;
+  const target = chartTarget(hash());
+  if (target.kind === 'profile' && target.id !== profile.id) reload();
+  else if (target.kind !== 'profile') replaceHash(`#${profile.id}`);
+}
+
 onMount(() => {
+  addEventListener('hashchange', reopen);
   const stop = onProfilesChange((change) => {
     if (forgotten) return;
     if (change.type === 'profiles-changed') {
@@ -553,7 +571,10 @@ onMount(() => {
     navigate('/#forgotten');
   });
   void load();
-  return stop;
+  return () => {
+    removeEventListener('hashchange', reopen);
+    stop();
+  };
 });
 </script>
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/ReadingPage.browser.test.ts && pnpm build && pnpm exec playwright test e2e/reading.spec.ts -g "skip link keeps"`
Expected: PASS. (82 tests in this run, then 3 e2e runs)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/e2e/reading.spec.ts apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/e2e/reading.spec.ts apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte
git commit -m "fix(web): /reading follows a change to the address after the #" -m "A # naming another profile loads the page afresh to open it, so nothing of one profile's charts, readings or waiting prompts carries into another's. The skip link's # names none: the page stays as it is and puts the open profile back in the address, so a reload or a shared link still opens it." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 8: A reading's notes, named from the chart it was written for

Three of plan 1b's deferred minors, one cause: a card shows "the fact's label and value from the chart" (spec §3.5), but the page named a kept reading's facts from whatever prompt text it held. (1) An imported reading's prompt is the file's text, so a crafted file could mislabel a verified tag (spec §6.2: nothing in a file is trusted). (2) A reading pasted with no prompt was named from today's chart prompt, so its own day's year pillar, transits and antars showed bare IDs. (3) A probe of `readingIds` against `buildPrompt` found 628 of the exact chart's 843 valid IDs on no prompt line at all, whatever the questions (the ticks change the instructions, never the chart lines): antar and pratyantar dashas other than the current ones, Jupiter's and Saturn's transits of other signs, gate.line IDs, nakshatras without their pada, later Saturn returns. Rulings: a reading made on this device keeps its own prompt, trusted and at hand at once; one from a file is marked `imported` when it comes in (an optional field: IndexedDB keeps it and an export leaves it out, so a re-import marks it again), and it and one with no prompt are named from a prompt rebuilt for their own birth, conventions and `asOfUtc` (`readingChart`, then `buildPrompt`), with today's chart prompt in the moment before; the year figures read the same prompt. A cited placement no prompt names gets words from its ID (`labelOf`), on a line of its own; any other ID stays bare rather than guessed at. Ruling on the rebuild's work: it takes the profile's chart when the reading was made from the same birth and conventions (compared field by field, so key order doesn't matter), as nearly all are; otherwise it still computes the birth-time sensitivity, because the rebuilt prompt's "Holds if the birth time is right within…" details now show in the notes. Each rebuild runs once a visit, in turn with the page's other engine work (the engine answers only the newest request of a kind). Figures other than the year stay on today's chart (plan 1c's ruling). The fake engine answers a year by its moment (`timings`).

**Files:**
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Modify: `apps/web/src/lib/reading/notes.ts`
- Modify: `apps/web/src/lib/reading/rebuild.ts`
- Modify: `apps/web/src/lib/reading/record.ts`
- Modify: `apps/web/src/lib/storage/yuhd-file.ts`
- Test: `apps/web/src/components/reading/ReadingPage.browser.test.ts`, `apps/web/src/lib/chart/testing.ts`, `apps/web/src/lib/reading/notes.test.ts`, `apps/web/src/lib/reading/rebuild.test.ts`, `apps/web/src/lib/storage/yuhd-file.test.ts`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: `ReadingRecord.imported?: true`; `readingChart(engine, reading, held)`, `ReadingChart`, `HeldChart` in `lib/reading/rebuild.ts` (replacing `rebuildIds`); `labelOf(id)` and `readingFacts(own, chart, cited?)` in `lib/reading/notes.ts`; `fakeEngine({ timings })` and `WINDOW_TIMING_2018` in `lib/chart/testing.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/ReadingPage.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.browser.test.ts b/apps/web/src/components/reading/ReadingPage.browser.test.ts
index c47539a..19abff6 100644
--- a/apps/web/src/components/reading/ReadingPage.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.browser.test.ts
@@ -13,6 +13,7 @@ import {
   storeWith,
   TIMING,
   WINDOW,
+  WINDOW_TIMING_2018,
 } from '../../lib/chart/testing';
 import { readingIds } from '../../lib/reading/citations';
 import type { ReadingRecord } from '../../lib/reading/record';
@@ -593,6 +594,43 @@ describe('the reading page', () => {
     await expect.poll(async () => (await store.readings(profile.id))[0]?.ids?.length ?? 0).toBeGreaterThan(0);
   });
 
+  it("names an imported reading's facts from the chart rebuilt for it, never from the file's own prompt", async () => {
+    // #given a reading from a file whose prompt calls the type something else
+    const profile = profileOf(EXACT);
+    const imported = {
+      ...kept(profile, 'From a file', '2026-12-10T10:00:00.000Z'),
+      imported: true as const,
+      prompt: '## The charts\n\n### Human Design\n\n- Type: Projector ⟦hd:type:manifestor⟧\n',
+    };
+    // #when the page opens it
+    await openPage(profile, { readings: [imported] });
+    // #then its tag is named as the chart names it
+    await expect.element(page.getByRole('button', { name: /^Human Design: Type: Manifestor/ })).toBeVisible();
+  });
+
+  it("names a reading pasted with no prompt from its own day's chart, its year as it was then", async () => {
+    // #given a reading pasted in 2018 with no prompt of yuhd's, citing that year's pillar
+    const profile = profileOf(WINDOW);
+    const then = '2018-07-01T00:00:00Z';
+    const pasted = readingOf({
+      profileId: profile.id,
+      createdAt: then,
+      keptAt: then,
+      asOfUtc: then,
+      promptDate: '2018-07-01',
+      request: null,
+      prompt: null,
+      input: profile.input,
+      conventions: profile.conventions,
+      text: '# Then\n\n## The core\n\nA year of earth ⟦bz:annual:2018:wu-xu⟧.',
+      ids: readingIds(WINDOW, WINDOW_TIMING_2018),
+    });
+    // #when the page opens it, the engine answering that day's year
+    await openPage(profile, { readings: [pasted], engine: fakeEngine({ timings: { [then]: WINDOW_TIMING_2018 } }) });
+    // #then its tag is named as that day's prompt names the year
+    await expect.element(page.getByRole('button', { name: /^BaZi: This year: 戊戌/ })).toBeVisible();
+  });
+
   it('lists a reading another tab keeps', async () => {
     const profile = profileOf(EXACT);
     const { store } = await openPage(profile);
```

`apps/web/src/lib/chart/testing.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/chart/testing.ts b/apps/web/src/lib/chart/testing.ts
index 4f1918f..17e7a18 100644
--- a/apps/web/src/lib/chart/testing.ts
+++ b/apps/web/src/lib/chart/testing.ts
@@ -7,11 +7,14 @@ import exactJson from './fixtures/exact.json';
 import positionsJson from './fixtures/positions.json';
 import timingJson from './fixtures/timing.json';
 import windowJson from './fixtures/window.json';
+import windowTiming2018Json from './fixtures/window-timing-2018.json';
 
 /** Fixtures and helpers for tests only; app code never imports this module. */
 export const EXACT = exactJson as unknown as ChartEnvelope;
 export const WINDOW = windowJson as unknown as ChartEnvelope;
 export const TIMING = timingJson as unknown as TimingReport;
+/** The window chart's year as of July 1, 2018. */
+export const WINDOW_TIMING_2018 = windowTiming2018Json as unknown as TimingReport;
 
 type PositionFixture = Record<'exact' | 'window' | 'reading', { utc: string; positions: Record<string, Position> }>;
 const POSITIONS = positionsJson as unknown as PositionFixture;
@@ -109,9 +112,10 @@ function envelopeFor(input: BirthInput, conventions: ConventionsOverride): Chart
 
 /**
  * Answers from the fixtures; like the real client, an answer a newer request of the same type replaced is stale, and
- * so is every answer still on its way when the engine is reset or terminated.
+ * so is every answer still on its way when the engine is reset or terminated. A year is TIMING unless `timings` holds
+ * one for the moment asked about.
  */
-export function fakeEngine(): FakeEngine {
+export function fakeEngine(options: { timings?: Readonly<Record<string, TimingReport>> } = {}): FakeEngine {
   const calls: EngineCalls = { chart: [], sensitivity: 0, timing: [], positions: [] };
   const latest = { chart: 0, sensitivity: 0, timing: 0, positions: 0 };
   const failures: Error[] = [];
@@ -150,7 +154,7 @@ export function fakeEngine(): FakeEngine {
     },
     timing: (_envelope, asOfUtc) => {
       calls.timing.push(asOfUtc);
-      return answer('timing', TIMING);
+      return answer('timing', options.timings?.[asOfUtc] ?? TIMING);
     },
     positions: (utc, bodies) => {
       calls.positions.push(bodies);
```

`apps/web/src/lib/reading/notes.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/notes.test.ts b/apps/web/src/lib/reading/notes.test.ts
index 493688c..ac64c56 100644
--- a/apps/web/src/lib/reading/notes.test.ts
+++ b/apps/web/src/lib/reading/notes.test.ts
@@ -5,7 +5,7 @@ import { EXACT, WINDOW } from '../chart/testing.ts';
 import { readingIds } from './citations.ts';
 import exactTimingJson from './fixtures/exact-timing-1y.json';
 import windowTimingJson from './fixtures/window-timing-1y.json';
-import { isTradition, placeNow, promptFacts, readingFacts, traditionOf, whatThisIs } from './notes.ts';
+import { isTradition, labelOf, placeNow, promptFacts, readingFacts, traditionOf, whatThisIs } from './notes.ts';
 
 const snapshot = (name: string): string => readFileSync(new URL(`./__prompts__/${name}.md`, import.meta.url), 'utf8');
 const EXACT_PROMPT = snapshot('exact');
@@ -124,7 +124,42 @@ describe('placeNow', () => {
   });
 });
 
+describe('labelOf', () => {
+  it.each([
+    ['jy:dasha:jupiter:ketu', "Antar dasha: Ketu, in Jupiter's maha dasha"],
+    ['jy:dasha:jupiter:rahu:ketu', 'Pratyantar dasha: Ketu, in Jupiter and Rahu'],
+    ['jy:transit:jupiter:aries', "Jupiter's transit of Aries"],
+    ['hd:gate:1.4', 'Gate 1, line 4'],
+    ['jy:moon:nakshatra:mrigashira', 'Moon in Mrigashira'],
+    ['jy:lagna:nakshatra:uttara-phalguni', 'Ascendant in Uttara Phalguni'],
+    ['sky:saturn-return:3', 'Saturn return 3'],
+  ])('names %s, which no prompt line names, in words', (id, label) => {
+    expect(labelOf(id)).toBe(label);
+  });
+
+  it('names nothing it would have to guess at', () => {
+    expect([labelOf('jy:dasha:pluto:ketu'), labelOf('hd:gate:x.4'), labelOf('bz:pillar:day')]).toEqual([
+      null,
+      null,
+      null,
+    ]);
+  });
+});
+
 describe('readingFacts', () => {
+  it('names a cited placement no prompt line names from its ID, on a line of its own', () => {
+    // #given a reading citing an antar dasha neither prompt prints
+    const facts = readingFacts(null, '- Moon: Taurus 27° ⟦jy:moon:house:9⟧', [
+      'jy:dasha:jupiter:ketu',
+      'jy:moon:house:9',
+    ]);
+    // #then it is named in words, apart from the Moon's line
+    expect([facts.get('jy:dasha:jupiter:ketu')?.[0]?.fact, facts.get('jy:moon:house:9')?.[0]?.fact]).toEqual([
+      "Antar dasha: Ketu, in Jupiter's maha dasha",
+      'Moon: Taurus 27°',
+    ]);
+  });
+
   it("numbers today's chart lines apart from the reading's own, so a row of one is never taken for the other", () => {
     // #given a reading's prompt and today's, each with one fact on its first line
     const own = '- Type: Manifestor ⟦hd:type:manifestor⟧';
```

`apps/web/src/lib/reading/rebuild.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/rebuild.test.ts b/apps/web/src/lib/reading/rebuild.test.ts
index 9267386..84b7973 100644
--- a/apps/web/src/lib/reading/rebuild.test.ts
+++ b/apps/web/src/lib/reading/rebuild.test.ts
@@ -1,13 +1,14 @@
 import { EngineError } from '@yuhd/engine/worker';
 import { describe, expect, it } from 'vitest';
 import { EXACT, fakeEngine, TIMING } from '../chart/testing.ts';
-import { readingIds } from './citations.ts';
-import { rebuildIds } from './rebuild.ts';
+import { readingChart } from './rebuild.ts';
 import { readingOf } from './testing.ts';
 
-describe('rebuildIds', () => {
-  it("rebuilds an imported reading's IDs from its own birth, conventions and moment", async () => {
-    // #given a reading imported with its conventions and the moment its year was taken
+const HELD = { input: readingOf({ profileId: 'p' }).input, conventions: {}, envelope: EXACT };
+
+describe('readingChart', () => {
+  it("rebuilds a reading's chart from its own birth and conventions, and its year as of its moment", async () => {
+    // #given a reading written with other conventions than the profile's chart, and the moment its year was taken
     const engine = fakeEngine();
     const reading = readingOf({
       profileId: 'p',
@@ -15,25 +16,36 @@ describe('rebuildIds', () => {
       conventions: { jyotish: { ayanamsa: 'raman' } },
       asOfUtc: '2026-06-01T08:00:00.000Z',
     });
-    // #when its IDs are rebuilt
-    const ids = await rebuildIds(engine, reading);
-    // #then the engine charted it with those conventions, as of that moment, and the IDs are the chart's and year's
-    expect([engine.calls.chart, engine.calls.timing, ids]).toEqual([
-      [{ jyotish: { ayanamsa: 'raman' } }],
-      ['2026-06-01T08:00:00.000Z'],
-      readingIds(
-        {
-          ...EXACT,
-          conventions: { ...EXACT.conventions, jyotish: { ...EXACT.conventions.jyotish, ayanamsa: 'raman' } },
-        },
-        TIMING,
-      ),
+    // #when its chart is rebuilt
+    const chart = await readingChart(engine, reading, HELD);
+    // #then the engine charted it with those conventions, as of that moment
+    expect([
+      engine.calls.chart,
+      engine.calls.timing,
+      chart?.envelope.conventions.jyotish.ayanamsa,
+      chart?.timing,
+    ]).toEqual([[{ jyotish: { ayanamsa: 'raman' } }], ['2026-06-01T08:00:00.000Z'], 'raman', TIMING]);
+  });
+
+  it("takes the profile's chart when the reading was written from the same birth and conventions", async () => {
+    // #given a reading written from the profile's birth and conventions, its fields in another order
+    const engine = fakeEngine();
+    const { lat, lon, time, sex } = HELD.input;
+    const reading = readingOf({ profileId: 'p', input: { sex, time, lon, lat }, conventions: {} });
+    // #when its chart is rebuilt
+    const chart = await readingChart(engine, reading, HELD);
+    // #then the engine charts nothing again, and only the year is asked for
+    expect([engine.calls.chart, engine.calls.sensitivity, engine.calls.timing.length, chart?.envelope]).toEqual([
+      [],
+      0,
+      1,
+      EXACT,
     ]);
   });
 
   it("passes on an engine error, for the page to leave the reading's tags unchecked", async () => {
     const engine = fakeEngine();
     engine.failNext(new EngineError('invalid-input', 'no such moment'));
-    await expect(rebuildIds(engine, readingOf({ profileId: 'p', ids: null }))).rejects.toThrow(EngineError);
+    await expect(readingChart(engine, readingOf({ profileId: 'p', ids: null }), null)).rejects.toThrow(EngineError);
   });
 });
```

`apps/web/src/lib/storage/yuhd-file.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/storage/yuhd-file.test.ts b/apps/web/src/lib/storage/yuhd-file.test.ts
index 9ac2d85..29e7cb7 100644
--- a/apps/web/src/lib/storage/yuhd-file.test.ts
+++ b/apps/web/src/lib/storage/yuhd-file.test.ts
@@ -235,13 +235,13 @@ describe('importProfiles', () => {
     if (!parsed.ok) throw new Error(parsed.reason);
     // #when it is imported
     await importProfiles(store, parsed.profiles, () => 'keep-both', NOW);
-    // #then the profile's conventions and every field of the reading came through
+    // #then the profile's conventions and every field of the reading came through, the reading marked as imported
     const [imported] = await store.list();
     const [kept] = await store.readings(imported?.id ?? '');
     const { id: _id, profileId: _profileId, ids: _ids, ...fields } = reading;
     expect([imported?.conventions, kept && { ...kept, id: undefined, profileId: undefined, ids: undefined }]).toEqual([
       chosen.conventions,
-      { ...fields, id: undefined, profileId: undefined, ids: undefined },
+      { ...fields, id: undefined, profileId: undefined, ids: undefined, imported: true },
     ]);
   });
 
@@ -282,6 +282,19 @@ describe('importProfiles', () => {
     expect(JSON.stringify([imported, await store.readings(imported?.id ?? '')])).not.toContain('sk-secret');
   });
 
+  it('marks each reading it brings in as read from a file, so its own prompt never names its facts', async () => {
+    // #given a file with a kept reading
+    const store = memoryProfileStore();
+    const parsed = parseYuhdFile(exportProfiles([profile], NOW, [readingOf({ profileId: profile.id })]), NOW.getTime());
+    if (!parsed.ok) throw new Error(parsed.reason);
+    // #when it is imported
+    await importProfiles(store, parsed.profiles, () => 'keep-both', NOW);
+    // #then the reading is marked as imported, with no IDs until this device rebuilds them
+    const [imported] = await store.list();
+    const [kept] = await store.readings(imported?.id ?? '');
+    expect([kept?.imported, kept?.ids]).toEqual([true, null]);
+  });
+
   it("keeps a question's words, not the spaces padding it", async () => {
     // #given a reading whose short question is padded with two million spaces
     const store = memoryProfileStore();
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/rebuild.test.ts src/lib/reading/notes.test.ts src/lib/storage/yuhd-file.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: FAIL: `readingChart` and `labelOf` missing; the import carries no mark; the imported reading's mark is named "Type: Projector" from the file, and the 2018 paste's by its bare ID (checked with a throwaway assertion on the old page).

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index 6700168..680a6b0 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -16,12 +16,12 @@ import { checkCitations, countCitations, readingIds } from '../../lib/reading/ci
 import { constellationOf } from '../../lib/reading/constellation';
 import { downloadName } from '../../lib/reading/download';
 import { chartLight, type Frontis, frontispieces } from '../../lib/reading/frontis';
-import { parseReading } from '../../lib/reading/markdown';
+import { type Block, parseReading } from '../../lib/reading/markdown';
 import { ageOn, CHILD_UNDER, localDate, type ReadingRequest, type TickId, VOICES } from '../../lib/reading/menu';
 import { type Place, placeNow, promptFacts, readingFacts } from '../../lib/reading/notes';
 import { buildPrompt } from '../../lib/reading/prompt';
 import { whatItReads } from '../../lib/reading/reads';
-import { rebuildIds } from '../../lib/reading/rebuild';
+import { type ReadingChart, readingChart } from '../../lib/reading/rebuild';
 import { newestFirst, type ReadingRecord } from '../../lib/reading/record';
 import {
   answeredRecord,
@@ -150,6 +150,10 @@ let visited = $state.raw<ReadonlySet<number>>(new Set([0]));
 let pasted = $state(false);
 let notice = $state<string | null>(null);
 let unchecked = $state.raw<ReadonlySet<string>>(new Set());
+/** Prompts rebuilt for readings whose own can't name their facts: one from a file, or pasted with none, by ID. */
+let rebuilt = $state.raw<ReadonlyMap<string, string>>(new Map());
+/** Each such reading's chart, asked for once a visit. */
+const ownCharts = new Map<string, Promise<ReadingChart | null>>();
 /** Readings this browser refused to save, held for the visit so a re-read of the store doesn't drop them. */
 let held = $state.raw<ReadingRecord[]>([]);
 let book = $state<ReturnType<typeof ReadingBook> | null>(null);
@@ -182,8 +186,20 @@ const chartPrompt = $derived(
 );
 const openIds = $derived(open?.ids ? new Set(open.ids) : null);
 const openBook = $derived(open ? bookOf(parseReading(open.text, openIds ?? new Set())) : null);
-const factsFor = (prompt: string | null) => readingFacts(prompt, chartPrompt);
-const openFacts = $derived(open ? factsFor(open.prompt) : new Map());
+const foundIn = (blocks: readonly Block[]): string[] =>
+  citationsOf(blocks).flatMap((c) => (c.status === 'found' ? [c.id] : []));
+/**
+ * The prompt that names a kept reading's facts: its own when it was made on this device; for one from a file, whose
+ * prompt is the file's, or one pasted with none, the prompt rebuilt for its own chart and moment, once it is.
+ */
+const promptOf = (reading: ReadingRecord): string | null =>
+  (reading.imported ? null : reading.prompt) ?? rebuilt.get(reading.id) ?? null;
+const openPrompt = $derived(open ? promptOf(open) : null);
+const openFacts = $derived(
+  open && openBook
+    ? readingFacts(openPrompt, chartPrompt, foundIn(openBook.pages.flatMap((p) => p.blocks)))
+    : new Map(),
+);
 /** Today's chart as the prompt words it, for what the menu's questions will read. */
 const chartFacts = $derived(promptFacts(chartPrompt));
 /** The page's bodies; "Then and now" lights those whose moments the reading cites; the menu, what its choices read. */
@@ -205,15 +221,14 @@ const starsLine = $derived(
       : `Its constellation: ${constellation.seen} of ${constellation.all} star${constellation.all === 1 ? '' : 's'} so far`,
 );
 const frontis = $derived(openBook && envelope ? frontispieces(openBook.pages, open?.request ?? null, envelope) : []);
-/** The year a reading was written for, as its prompt gave it; a reading pasted with no prompt, today's year. */
+/** The year a reading was written for, as its prompt gives it; today's year until a rebuilt one is ready. */
 const year = $derived(
-  open?.prompt
-    ? { events: yearEvents(open.prompt), asOfUtc: open.asOfUtc }
+  open && openPrompt
+    ? { events: yearEvents(openPrompt), asOfUtc: open.asOfUtc }
     : { events: yearEvents(chartPrompt), asOfUtc: timing?.asOfUtc ?? open?.asOfUtc ?? '' },
 );
 /** The found tags of a page, for the parts of its figure they light. */
-const foundOn = (at: number): string[] =>
-  citationsOf(openBook?.pages[at]?.blocks ?? []).flatMap((c) => (c.status === 'found' ? [c.id] : []));
+const foundOn = (at: number): string[] => foundIn(openBook?.pages[at]?.blocks ?? []);
 const name = $derived(profile ? displayName(profile) : '');
 const keptOn = (record: ReadingRecord): string =>
   birthDate(localDate(new Date(record.keptAt ?? record.createdAt), timeZone));
@@ -369,12 +384,64 @@ function retry(): void {
   if (profile && store) void compute(profile, store);
 }
 
+/** The chart a reading was written for, rebuilt once a visit, in turn with the page's other work for the engine. */
+function chartFor(reading: ReadingRecord): Promise<ReadingChart | null> {
+  const asked = ownCharts.get(reading.id);
+  if (asked) return asked;
+  const held = profile && envelope ? { input: profile.input, conventions: profile.conventions, envelope } : null;
+  const pending = inTurn(() => readingChart(engine, reading, held));
+  ownCharts.set(reading.id, pending);
+  // One the engine didn't answer is asked for again the next time it is needed.
+  const forget = (): void => {
+    ownCharts.delete(reading.id);
+  };
+  pending.then((chart) => chart ?? forget(), forget);
+  return pending;
+}
+
+/** A reading's prompt as yuhd would make it from the chart and moment it was written for, to name its facts. */
+function rebuiltPrompt(reading: ReadingRecord, chart: ReadingChart, owner: Profile): string {
+  const then = ageOn(owner.details.date, reading.promptDate);
+  return buildPrompt({
+    envelope: chart.envelope,
+    timing: chart.timing,
+    request: reading.request ?? { ticks: [], voice: 'gentle', question: '', child: then < CHILD_UNDER },
+    age: then,
+    today: reading.promptDate,
+    timeZone,
+    conventions: reading.conventions,
+    returning: false,
+  });
+}
+
+function keepRebuilt(reading: ReadingRecord, chart: ReadingChart): void {
+  if (profile) rebuilt = new Map([...rebuilt, [reading.id, rebuiltPrompt(reading, chart, profile)]]);
+}
+
+async function nameFacts(reading: ReadingRecord): Promise<void> {
+  try {
+    const chart = await chartFor(reading);
+    if (chart) keepRebuilt(reading, chart);
+  } catch (error) {
+    console.warn('yuhd: the chart a reading was written for could not be rebuilt', error);
+  }
+}
+
+// A kept reading from a file, or pasted with no prompt, is named from its own chart and moment, rebuilt here.
+$effect(() => {
+  const reading = open;
+  if (!reading || !ready || promptOf(reading) !== null) return;
+  untrack(() => void nameFacts(reading));
+});
+
 /** Readings imported from a file come with no IDs: rebuild each from its own chart and moment (spec §6.2). */
 async function rebuildImported(source: ProfileStore, profileId: string): Promise<void> {
   const failed = new Set(unchecked);
   for (const reading of readings.filter((r) => r.state === 'kept' && r.ids === null)) {
     try {
-      const ids = await rebuildIds(engine, reading);
+      const chart = await chartFor(reading);
+      if (chart) keepRebuilt(reading, chart);
+      const ids = chart ? readingIds(chart.envelope, chart.timing) : null;
       // Set on the record as it is now: one deleted meanwhile, here or in another tab, stays deleted.
       if (!ids || forgotten || !(await source.setReadingIds(reading.id, ids))) failed.add(reading.id);
     } catch (error) {
@@ -462,7 +529,8 @@ function checkFor(text: string, answering: ReadingRecord | null): CheckedPaste {
   if (!ids) return { ok: false, problem: 'Working out your charts first. Try again in a moment.' };
   const result = checkPaste(text, ids);
   if (!result.ok) return result;
-  return { ...result, blocks: parseReading(text, ids), facts: factsFor(answering?.prompt ?? null) };
+  const blocks = parseReading(text, ids);
+  return { ...result, blocks, facts: readingFacts(answering?.prompt ?? null, chartPrompt, foundIn(blocks)) };
 }
 
 /** Keeps a checked paste: as the answer to its prompt, or against today's charts when it answers none. */
```

`apps/web/src/lib/reading/notes.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/notes.ts b/apps/web/src/lib/reading/notes.ts
index a90aaea..c8cc522 100644
--- a/apps/web/src/lib/reading/notes.ts
+++ b/apps/web/src/lib/reading/notes.ts
@@ -1,5 +1,6 @@
 import { extractCitations } from '@yuhd/engine/ids';
 import { WHAT_THIS_IS, type WhatKind } from '../../content/what-this-is.ts';
+import { GRAHA_NAMES, isKey, nakshatraName, SIGN_NAMES } from '../chart/names.ts';
 
 export type Tradition = 'hd' | 'jy' | 'bz' | 'sky';
 
@@ -128,15 +129,63 @@ export function placeNow(id: string, here: ReadonlySet<string>, lit: ReadonlySet
 
 /** Where today's chart prompt's line numbers start, so its rows never share a number with a reading's own prompt. */
 const CHART_LINES = 1_000_000;
+/** Where the lines naming placements no prompt names start, each a row of its own. */
+const NAMED_LINES = 2_000_000;
+
+const grahaName = (key: string | undefined): string | null =>
+  key !== undefined && isKey(GRAHA_NAMES, key) ? GRAHA_NAMES[key] : null;
+
+/**
+ * A placement no prompt line names, in words: an antar or pratyantar dasha other than the current ones, a slow
+ * planet's transit of another sign, a gate's line, a nakshatra without its pada, a later Saturn return. A reading may
+ * cite one, since its ID is the chart's; null for any other ID, rather than a guess.
+ */
+export function labelOf(id: string): string | null {
+  const [system, field, ...rest] = id.split(':');
+  if (system === 'jy' && field === 'dasha' && (rest.length === 2 || rest.length === 3)) {
+    const [maha, antar, pratyantar] = rest.map(grahaName);
+    if (!maha || !antar || (rest.length === 3 && !pratyantar)) return null;
+    return pratyantar
+      ? `Pratyantar dasha: ${pratyantar}, in ${maha} and ${antar}`
+      : `Antar dasha: ${antar}, in ${maha}'s maha dasha`;
+  }
+  if (system === 'jy' && field === 'transit' && rest.length === 2) {
+    const [graha, sign = ''] = rest;
+    const name = grahaName(graha);
+    return name && isKey(SIGN_NAMES, sign) ? `${name}'s transit of ${SIGN_NAMES[sign]}` : null;
+  }
+  if (system === 'jy' && rest.length === 2 && rest[0] === 'nakshatra' && rest[1]) {
+    const who = field === 'lagna' ? 'Ascendant' : grahaName(field);
+    return who ? `${who} in ${nakshatraName(rest[1])}` : null;
+  }
+  if (system === 'hd' && field === 'gate' && rest.length === 1) {
+    const [, gate, line] = /^(\d{1,2})\.([1-6])$/.exec(rest[0] ?? '') ?? [];
+    return gate && line ? `Gate ${gate}, line ${line}` : null;
+  }
+  if (system === 'sky' && field === 'saturn-return' && rest.length === 1 && /^\d+$/.test(rest[0] ?? '')) {
+    return `Saturn return ${rest[0]}`;
+  }
+  return null;
+}
 
 /**
- * The facts behind a reading's tags (spec §3.5): as its own prompt gave them, and as today's chart prompt gives them for
- * any tag its own lacks. The two prompts' lines are numbered apart, so a row of one is never taken for a row of the
- * other when a mark names each row once.
+ * The facts behind a reading's tags (spec §3.5): as its own prompt gave them, as today's chart prompt gives them for
+ * any tag its own lacks, and in words from the ID for a cited placement neither prompt names. The prompts' lines are
+ * numbered apart, so a row of one is never taken for a row of another when a mark names each row once.
  */
-export function readingFacts(own: string | null, chart: string): ReadonlyMap<string, readonly PromptFact[]> {
+export function readingFacts(
+  own: string | null,
+  chart: string,
+  cited: Iterable<string> = [],
+): ReadonlyMap<string, readonly PromptFact[]> {
   const today = [...promptFacts(chart)].map(
     ([id, facts]) => [id, facts.map((fact) => ({ ...fact, line: fact.line + CHART_LINES }))] as const,
   );
-  return new Map([...today, ...promptFacts(own ?? '')]);
+  const facts = new Map<string, readonly PromptFact[]>([...today, ...promptFacts(own ?? '')]);
+  let line = NAMED_LINES;
+  for (const id of cited) {
+    const label = facts.has(id) ? null : labelOf(id);
+    if (label) facts.set(id, [{ line: line++, section: '', fact: label, detail: null }]);
+  }
+  return facts;
 }
```

`apps/web/src/lib/reading/rebuild.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/rebuild.ts b/apps/web/src/lib/reading/rebuild.ts
index 67a94cb..a9edcb2 100644
--- a/apps/web/src/lib/reading/rebuild.ts
+++ b/apps/web/src/lib/reading/rebuild.ts
@@ -1,15 +1,40 @@
+import type { BirthInput, ChartEnvelope, ConventionsOverride, TimingReport } from '@yuhd/engine';
 import { computeEnvelope } from '../chart/chart-session.ts';
 import type { EngineHandle } from '../engine/engine-store.ts';
-import { readingIds } from './citations.ts';
 import type { ReadingRecord } from './record.ts';
 
+/** The chart and year a reading was written for. */
+export type ReadingChart = { envelope: ChartEnvelope; timing: TimingReport };
+
+/** The profile's chart as the page holds it, with the birth and conventions it was computed from. */
+export type HeldChart = { input: BirthInput; conventions: ConventionsOverride; envelope: ChartEnvelope };
+
+/** A value as JSON with every object's keys in order, so the same birth written in another order compares equal. */
+function canonical(value: unknown): string {
+  return JSON.stringify(value, (_key, v: unknown) =>
+    v !== null && typeof v === 'object' && !Array.isArray(v)
+      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
+      : v,
+  );
+}
+
 /**
- * An imported reading's IDs, rebuilt from its own birth, conventions and moment with the engine as it is now (spec
- * §6.2): nothing in a file is trusted. Null when the engine answered for a newer request; an engine error is thrown.
+ * The chart and year a reading was written for, rebuilt with the engine as it is now (spec §6.2: nothing in a file is
+ * trusted): the profile's own chart when the reading was made from the same birth and conventions, as most are, else
+ * one charted from the reading's; its year as of the reading's moment. Null when the engine answered for a newer
+ * request; an engine error is thrown.
  */
-export async function rebuildIds(engine: EngineHandle, reading: ReadingRecord): Promise<string[] | null> {
-  const envelope = await computeEnvelope(engine, reading.input, reading.conventions);
+export async function readingChart(
+  engine: EngineHandle,
+  reading: ReadingRecord,
+  held: HeldChart | null,
+): Promise<ReadingChart | null> {
+  const same =
+    held !== null &&
+    canonical(held.input) === canonical(reading.input) &&
+    canonical(held.conventions) === canonical(reading.conventions);
+  const envelope = same ? held.envelope : await computeEnvelope(engine, reading.input, reading.conventions);
   if (!envelope) return null;
   const year = await engine.run((client) => client.timing(envelope, reading.asOfUtc));
-  return year.status === 'ok' ? readingIds(envelope, year.value) : null;
+  return year.status === 'ok' ? { envelope, timing: year.value } : null;
 }
```

`apps/web/src/lib/reading/record.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/record.ts b/apps/web/src/lib/reading/record.ts
index 9ca5ae0..461d4c6 100644
--- a/apps/web/src/lib/reading/record.ts
+++ b/apps/web/src/lib/reading/record.ts
@@ -32,6 +32,8 @@ export type ReadingRecord = {
   text: string;
   /** The IDs its citations are checked against; null after an import, until /reading rebuilds them (spec §6.2). */
   ids: string[] | null;
+  /** Read from a `.yuhd` file: its prompt is the file's, so its facts are named from the chart rebuilt for it. */
+  imported?: true;
   thread: ThreadTurn[];
   stoppedEarly: boolean;
 };
```

`apps/web/src/lib/storage/yuhd-file.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/storage/yuhd-file.ts b/apps/web/src/lib/storage/yuhd-file.ts
index e54d1e3..b2724e9 100644
--- a/apps/web/src/lib/storage/yuhd-file.ts
+++ b/apps/web/src/lib/storage/yuhd-file.ts
@@ -369,7 +369,14 @@ export async function importProfiles(
     const kept = replacing ? await store.readings(replacing.id) : [];
     for (const reading of readings) {
       if (kept.some((k) => k.createdAt === reading.createdAt && k.text === reading.text)) continue;
-      readingWrites.push({ ...exportedReading(reading), id: crypto.randomUUID(), profileId, state: 'kept', ids: null });
+      readingWrites.push({
+        ...exportedReading(reading),
+        id: crypto.randomUUID(),
+        profileId,
+        state: 'kept',
+        ids: null,
+        imported: true,
+      });
     }
   }
   await store.putMany(writes, readingWrites);
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/rebuild.test.ts src/lib/reading/notes.test.ts src/lib/storage/yuhd-file.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: PASS. (157 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/chart/testing.ts apps/web/src/lib/reading/notes.test.ts apps/web/src/lib/reading/notes.ts apps/web/src/lib/reading/rebuild.test.ts apps/web/src/lib/reading/rebuild.ts apps/web/src/lib/reading/record.ts apps/web/src/lib/storage/yuhd-file.test.ts apps/web/src/lib/storage/yuhd-file.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/chart/testing.ts apps/web/src/lib/reading/notes.test.ts apps/web/src/lib/reading/notes.ts apps/web/src/lib/reading/rebuild.test.ts apps/web/src/lib/reading/rebuild.ts apps/web/src/lib/reading/record.ts apps/web/src/lib/storage/yuhd-file.test.ts apps/web/src/lib/storage/yuhd-file.ts
git commit -m "fix(web): a reading's notes are named from the chart it was written for" -m "A reading from a .yuhd file, or pasted with no prompt, is named from a prompt rebuilt for its own birth, conventions and moment, never from a file's text, so its year pillars, passed transits and antars read as they were. A cited placement no prompt line names is named from its ID. The rebuild takes the profile's chart when the reading was made from it." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 9: /chart's lit row, held until the page keeps its size

Plan 1c's hand-off: on phone WebKit under a full run's load, a link's lit row on `/chart` still left the view now and then, because 91a765f's hold let go after a fixed 4 s, and a slow device can still be drawing then (Safari doesn't anchor its scroll). `holdInView` now lets go once the page has kept its size for 1.5 s, restarting that wait at each change of size, with 30 s as the most it holds, and any scroll of the visitor's own still lets go at once. Two tests pin both edges, each red under the fixed hold: growth every 0.75 s for six seconds keeps the row in view after the last of it, and after 2.5 s of stillness a late growth no longer pulls the page back. The hand-off also asked to look at `home.spec`'s keyboard test under load: at 10 workers it failed 28 runs in 40, always at "Loading places…" with every keystroke in place. The place list (a 1.9 MB file, fetched on first use) loaded in up to 31 s there and never hung (80 of 80 with a 60 s wait). Ruling: the test waits for it as long as a click would (the suite's 60 s), as `enterBirth` already does by clicking; the page is unchanged. Checked after the change: the lit-row and keyboard tests 12 times over at 8 workers, then the reading, chart and home suites 4 times over at 10 workers, 468 passed.

**Files:**
- Modify: `apps/web/src/components/chart/ChartPage.svelte`
- Test: `apps/web/e2e/home.spec.ts`, `apps/web/src/components/chart/ChartPage.browser.test.ts`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: No new names: `holdInView` in `ChartPage.svelte` holds until the page settles.

- [ ] **Step 1: Write the failing tests**

`apps/web/e2e/home.spec.ts` (apply this change):

```diff
diff --git a/apps/web/e2e/home.spec.ts b/apps/web/e2e/home.spec.ts
index ab0601f..416bbef 100644
--- a/apps/web/e2e/home.spec.ts
+++ b/apps/web/e2e/home.spec.ts
@@ -124,7 +124,8 @@ test('the keyboard alone fills and confirms the form', async ({ page }, info) =>
   await page.keyboard.type('1049P');
   await page.keyboard.press('Tab');
   await page.keyboard.type('kyoto');
-  await expect(page.getByRole('option').first()).toBeVisible();
+  // The place list loads on first use; on a busy machine that outlasts a default wait, so this waits as a click would.
+  await expect(page.getByRole('option').first()).toBeVisible({ timeout: 60_000 });
   await page.keyboard.press('ArrowDown');
   await page.keyboard.press('Enter');
   await page.keyboard.press('Enter');
```

`apps/web/src/components/chart/ChartPage.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/chart/ChartPage.browser.test.ts b/apps/web/src/components/chart/ChartPage.browser.test.ts
index 1ecb3a6..dc6c445 100644
--- a/apps/web/src/components/chart/ChartPage.browser.test.ts
+++ b/apps/web/src/components/chart/ChartPage.browser.test.ts
@@ -254,6 +254,55 @@ describe('the chart page', () => {
       }
     });
 
+    it('keeps the lit row in view for as long as the charts above it keep growing, however slow the device', async () => {
+      // #given a page that, like Safari, does not anchor its scroll, opened on a link to the type's row
+      document.documentElement.style.overflowAnchor = 'none';
+      const grown: HTMLElement[] = [];
+      try {
+        const profile = profileOf(EXACT);
+        const { container } = await openPage(profile, { hash: () => `#${profile.id}/hd:type:manifestor` });
+        await expect.poll(() => cited(container)).toEqual(['hd.type']);
+        const row = page.elementLocator(container.querySelector('[data-cited]') as Element);
+        await expect.element(row).toBeInViewport();
+        // #when something above the row grows a little at a time for six seconds, as a slow device draws
+        for (let step = 0; step < 8; step += 1) {
+          await new Promise((resolve) => setTimeout(resolve, 750));
+          const piece = document.createElement('div');
+          piece.style.height = '600px';
+          container.querySelector('main')?.prepend(piece);
+          grown.push(piece);
+        }
+        // #then the row is still brought back into view after the last of it
+        await expect.element(row).toBeInViewport();
+      } finally {
+        for (const piece of grown) piece.remove();
+        document.documentElement.style.overflowAnchor = '';
+      }
+    });
+
+    it('lets the lit row go once the page has stopped growing, so a later change moves the page as usual', async () => {
+      // #given a page that does not anchor its scroll, opened on a link to the type's row, left still for a while
+      document.documentElement.style.overflowAnchor = 'none';
+      const tall = document.createElement('div');
+      try {
+        const profile = profileOf(EXACT);
+        const { container } = await openPage(profile, { hash: () => `#${profile.id}/hd:type:manifestor` });
+        await expect.poll(() => cited(container)).toEqual(['hd.type']);
+        const row = page.elementLocator(container.querySelector('[data-cited]') as Element);
+        await expect.element(row).toBeInViewport();
+        await new Promise((resolve) => setTimeout(resolve, 2500));
+        // #when something above it grows long after
+        tall.style.height = '3000px';
+        container.querySelector('main')?.prepend(tall);
+        await new Promise((resolve) => setTimeout(resolve, 500));
+        // #then the page is not pulled back to the row
+        await expect.element(row).not.toBeInViewport();
+      } finally {
+        tall.remove();
+        document.documentElement.style.overflowAnchor = '';
+      }
+    });
+
     it('opens the fold that holds a cited row', async () => {
       const profile = profileOf(EXACT);
       const { container } = await openPage(profile, { hash: () => `#${profile.id}/hd:channel:1-8` });
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/chart/ChartPage.browser.test.ts && pnpm build && pnpm exec playwright test e2e/reading.spec.ts e2e/home.spec.ts -g "placement lit|keyboard" --repeat-each 12 --workers 8`
Expected: FAIL: both new tests (the row left out of view after 4 s; the page pulled back after the stillness).

- [ ] **Step 3: Write the code**

`apps/web/src/components/chart/ChartPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/chart/ChartPage.svelte b/apps/web/src/components/chart/ChartPage.svelte
index dac8401..1694afa 100644
--- a/apps/web/src/components/chart/ChartPage.svelte
+++ b/apps/web/src/components/chart/ChartPage.svelte
@@ -661,24 +661,32 @@ $effect(() => {
   return () => observer.disconnect();
 });
 
-const LIT_SETTLES_MS = 4000;
+/** The page has settled once it has kept its size this long. */
+const LIT_QUIET_MS = 1500;
+/** However long the page keeps changing, the row is let go after this. */
+const LIT_HOLD_MAX_MS = 30_000;
 const OWN_SCROLLS = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
 
 /**
  * Safari doesn't anchor its scroll, so a figure that finishes drawing above a lit row after the jump would push the
- * row out of view. Until the page settles, a row pushed out comes back; any scroll of the visitor's own lets it go.
+ * row out of view. Until the page has kept its size for a moment, however slowly the device draws, a row pushed out
+ * comes back; any scroll of the visitor's own lets it go.
  */
 function holdInView(row: Element): () => void {
   const observer = new ResizeObserver(() => {
     const box = row.getBoundingClientRect();
     if (box.top < 0 || box.bottom > innerHeight) row.scrollIntoView({ block: 'center' });
+    clearTimeout(quiet);
+    quiet = setTimeout(release, LIT_QUIET_MS);
   });
   const release = (): void => {
     observer.disconnect();
-    clearTimeout(settled);
+    clearTimeout(quiet);
+    clearTimeout(longest);
     for (const scroll of OWN_SCROLLS) removeEventListener(scroll, release);
   };
-  const settled = setTimeout(release, LIT_SETTLES_MS);
+  let quiet = setTimeout(release, LIT_QUIET_MS);
+  const longest = setTimeout(release, LIT_HOLD_MAX_MS);
   for (const scroll of OWN_SCROLLS) addEventListener(scroll, release, { passive: true });
   observer.observe(document.body);
   return release;
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/chart/ChartPage.browser.test.ts && pnpm build && pnpm exec playwright test e2e/reading.spec.ts e2e/home.spec.ts -g "placement lit|keyboard" --repeat-each 12 --workers 8`
Expected: PASS. (94 tests in this run, then 84 e2e runs)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/e2e/home.spec.ts apps/web/src/components/chart/ChartPage.browser.test.ts apps/web/src/components/chart/ChartPage.svelte; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/e2e/home.spec.ts apps/web/src/components/chart/ChartPage.browser.test.ts apps/web/src/components/chart/ChartPage.svelte
git commit -m "fix(web): a lit row is held in view until the chart page keeps its size" -m "The 4-second hold let go too early on a slow phone: a figure that finished drawing later pushed the lit row out of view in WebKit. The row is now held until the page has kept its size for a moment and a half (at most 30 s), and any scroll of the visitor's own still lets it go. The home page's keyboard test waits for the place list as long as a click would: under load it loaded in up to 31 s, never hung." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 10: No component takes a class global.css styles

Plan 1c's review found three components whose classes shared a name with a rule in `global.css` (the home page's stylesheet, loaded on every page), so that rule reached into them (`.sky`, `.pillar`, `.back`). A guard already checked `components/chart` (`chart-classes.test.ts`); it now covers every Svelte component in every folder (`component-classes.test.ts`) and also reads class names in quotes inside a `class={…}` expression, as the menu gives Copy prompt `class={quiet ? 'quiet' : 'go'}`. It found nine: the home form's `.actions` rule (`display: flex`, `gap: 18px`, `margin-top: 18px`) reached the rows of the menu, the paste box, the back matter and `/profiles`, and its `.confirm` the back matter's delete question; `.han` (three figures) and `.which` (the paste box's chooser) clashed only by name, as their global rules need a `.pillar` or `.lore` too. Each is renamed (`.take-actions`, `.paste-actions`, `.matter-actions`, `.confirming`, `.profile-actions`, `.hanzi`, `.answering`). Ruling: every row keeps the 18 px it showed, now written in its own rule, so nothing moves: a throwaway Playwright probe measured each row's gap to the element above it on desktop Chromium and phone WebKit before and after, and all ten gaps match. Task 4's `BaziImage` uses `.hanzi` from the start. The three classes shared on purpose stay: `brand`, `visually-hidden`, `go`.

**Files:**
- Modify: `apps/web/src/components/profiles/ProfilesPage.svelte`
- Modify: `apps/web/src/components/reading/BackMatter.svelte`
- Modify: `apps/web/src/components/reading/FrontisChapter.svelte`
- Modify: `apps/web/src/components/reading/FrontisYear.svelte`
- Modify: `apps/web/src/components/reading/Menu.svelte`
- Modify: `apps/web/src/components/reading/PasteBack.svelte`
- Delete: `apps/web/src/components/chart/chart-classes.test.ts`
- Test: `apps/web/src/components/component-classes.test.ts`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: No new names: the renamed classes above; `component-classes.test.ts` replaces `chart/chart-classes.test.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/chart/chart-classes.test.ts`: delete it with `git rm apps/web/src/components/chart/chart-classes.test.ts`, which stages the deletion.

`apps/web/src/components/component-classes.test.ts`:

```ts
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Classes components take from the site on purpose: the brand link, the screen-reader utility, the Ember pill. */
const SHARED: ReadonlySet<string> = new Set(['brand', 'visually-hidden', 'go']);
const HERE = new URL('.', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, HERE), 'utf8');

function siteClasses(css: string): Set<string> {
  const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{[^{}]*\}/g, '{}');
  return new Set([...selectors.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1] ?? ''));
}

/** The classes a component's markup gives: written out, by directive, or named in quotes inside an expression. */
function markupClasses(source: string): string[] {
  const markup = source.replace(/<script[\s\S]*?<\/script>/, '').replace(/<style[\s\S]*?<\/style>/, '');
  const attributes = [...markup.matchAll(/\bclass="([^"]*)"/g)].flatMap((m) => (m[1] ?? '').split(/\s+/));
  const directives = [...markup.matchAll(/\bclass:([a-zA-Z][\w-]*)/g)].map((m) => m[1] ?? '');
  const expressions = [...markup.matchAll(/\bclass=\{([^}]*)\}/g)].flatMap((m) =>
    [...(m[1] ?? '').matchAll(/'([^']*)'/g)].flatMap((quoted) => (quoted[1] ?? '').split(/\s+/)),
  );
  return [...attributes, ...directives, ...expressions].filter((name) => name !== '');
}

describe('component classes', () => {
  it('never reuse a class the site-wide stylesheet defines, except the three shared on purpose', () => {
    // #given every Svelte component, in every folder, and the classes global.css styles
    const site = siteClasses(read('../styles/global.css'));
    const files = (readdirSync(HERE, { recursive: true }) as string[]).filter((name) => name.endsWith('.svelte'));
    expect([site.has('actions'), files.some((file) => file.startsWith('reading'))]).toEqual([true, true]);
    // #then none gives an element a class global.css also styles, whose rules would reach into it
    const clashes = files.flatMap((file) =>
      [...new Set(markupClasses(read(file)))]
        .filter((name) => site.has(name) && !SHARED.has(name))
        .map((name) => `${file}: .${name}`),
    );
    expect(clashes).toEqual([]);
  });

  it('reads a class named inside an expression, as Copy prompt takes its own', () => {
    expect(markupClasses(`<button class={quiet ? 'quiet' : 'go now'}>Copy</button>`)).toEqual(['quiet', 'go', 'now']);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/components/component-classes.test.ts src/components/reading src/components/profiles`
Expected: FAIL: the guard lists the nine clashes (`profiles/ProfilesPage.svelte: .actions` and eight more).

- [ ] **Step 3: Write the code**

`apps/web/src/components/profiles/ProfilesPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/profiles/ProfilesPage.svelte b/apps/web/src/components/profiles/ProfilesPage.svelte
index 571435a..3c9e3bd 100644
--- a/apps/web/src/components/profiles/ProfilesPage.svelte
+++ b/apps/web/src/components/profiles/ProfilesPage.svelte
@@ -212,7 +212,7 @@ async function forgetAll(): Promise<void> {
             />
             <p class="when">{profile.details.date} · {profile.details.place.label}</p>
             <p class="read">{reading(profile)}</p>
-            <p class="actions">
+            <p class="profile-actions">
               <a href={`/chart#${profile.id}`}>Open charts<span class="visually-hidden">{' '}for {displayName(profile)}</span></a>
               <a href={`/#edit-${profile.id}`}>Edit birth details</a>
               <button type="button" onclick={() => void exportAll([profile])}>Export</button>
@@ -337,7 +337,7 @@ async function forgetAll(): Promise<void> {
     color: var(--ink-2);
   }
 
-  .actions,
+  .profile-actions,
   .tools,
   .forget {
     display: flex;
@@ -346,6 +346,10 @@ async function forgetAll(): Promise<void> {
     gap: 8px 22px;
   }
 
+  .profile-actions {
+    margin-top: 18px;
+  }
+
   button,
   a,
   .import span {
```

`apps/web/src/components/reading/BackMatter.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/BackMatter.svelte b/apps/web/src/components/reading/BackMatter.svelte
index ba499a9..d6bed34 100644
--- a/apps/web/src/components/reading/BackMatter.svelte
+++ b/apps/web/src/components/reading/BackMatter.svelte
@@ -38,7 +38,7 @@ async function ask(): Promise<void> {
 <div class="back-matter">
   {#if chapter}<p class="chapter">{chapter}</p>{/if}
   <p class="colophon">{colophon}</p>
-  <div class="actions">
+  <div class="matter-actions">
     <button type="button" class="quiet" onclick={onprint}>Print the keepsake</button>
     <button type="button" class="quiet" onclick={() => void copy()}>Copy the text</button>
     {#if prompt}
@@ -50,7 +50,7 @@ async function ask(): Promise<void> {
   </div>
   <p class="status" role="status">{status}</p>
   {#if deleting}
-    <div class="confirm" role="group" aria-labelledby="{uid}-question">
+    <div class="confirming" role="group" aria-labelledby="{uid}-question">
       <p id="{uid}-question">Delete this reading? It can't be brought back unless you exported it.</p>
       <button type="button" class="quiet" onclick={() => void ondelete()}>Yes, delete this reading</button>
       <button type="button" class="quiet" bind:this={keep} onclick={() => (deleting = false)}>Keep it</button>
@@ -82,14 +82,18 @@ async function ask(): Promise<void> {
     color: var(--ink-3);
   }
 
-  .actions,
-  .confirm {
+  .matter-actions,
+  .confirming {
     display: flex;
     flex-wrap: wrap;
     gap: 12px 26px;
     align-items: baseline;
   }
 
+  .matter-actions {
+    margin-top: 18px;
+  }
+
   .quiet {
     padding: 0;
     border: 0;
@@ -116,11 +120,11 @@ async function ask(): Promise<void> {
     color: var(--arc-soft);
   }
 
-  .confirm {
+  .confirming {
     margin-top: 10px;
   }
 
-  .confirm p {
+  .confirming p {
     flex-basis: 100%;
     margin: 0;
     font-size: 17px;
```

`apps/web/src/components/reading/FrontisChapter.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/FrontisChapter.svelte b/apps/web/src/components/reading/FrontisChapter.svelte
index 89a4b0d..5b66e3a 100644
--- a/apps/web/src/components/reading/FrontisChapter.svelte
+++ b/apps/web/src/components/reading/FrontisChapter.svelte
@@ -33,7 +33,7 @@ const caption = $derived(dashas && lucky ? 'maha dashas, then luck pillars' : da
       {#each chapter.lucks as luck (luck.x)}
         <line class="tick" x1={luck.x} y1={luckY - 4} x2={luck.x} y2={luckY + 4}></line>
         {#if luck.lit}<line class="span" x1={luck.x} y1={luckY} x2={luck.to} y2={luckY}></line>{/if}
-        <text class="han" class:lit={luck.lit} x={luck.x + 6} y={luckY + 26} lang="zh-Hans">{luck.han}</text>
+        <text class="hanzi" class:lit={luck.lit} x={luck.x + 6} y={luckY + 26} lang="zh-Hans">{luck.han}</text>
       {/each}
     {/if}
     <line class="here" x1={chapter.here} y1="22" x2={chapter.here} y2={dashas && lucky ? 126 : 68}></line>
@@ -82,7 +82,7 @@ const caption = $derived(dashas && lucky ? 'maha dashas, then luck pillars' : da
     text-anchor: middle;
   }
 
-  .han {
+  .hanzi {
     font-family: var(--face-han);
     font-size: 15px;
     fill: var(--ink-3);
```

`apps/web/src/components/reading/FrontisYear.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/FrontisYear.svelte b/apps/web/src/components/reading/FrontisYear.svelte
index d0089cb..808df9a 100644
--- a/apps/web/src/components/reading/FrontisYear.svelte
+++ b/apps/web/src/components/reading/FrontisYear.svelte
@@ -22,7 +22,7 @@ const isHan = (text: string): boolean => hanSegments(text).some((segment) => seg
       {#if turn.name}
         <text
           class:lit={turn.lit}
-          class:han={isHan(turn.label)}
+          class:hanzi={isHan(turn.label)}
           lang={isHan(turn.label) ? 'zh-Hans' : undefined}
           x={turn.name.x}
           y={turn.name.above ? turn.y - 14 : turn.y + 24}>{turn.label}</text
@@ -66,7 +66,7 @@ const isHan = (text: string): boolean => hanSegments(text).some((segment) => seg
     text-anchor: middle;
   }
 
-  text.han {
+  text.hanzi {
     font-family: var(--face-han);
     font-style: normal;
   }
```

`apps/web/src/components/reading/Menu.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/Menu.svelte b/apps/web/src/components/reading/Menu.svelte
index f432287..5a083d4 100644
--- a/apps/web/src/components/reading/Menu.svelte
+++ b/apps/web/src/components/reading/Menu.svelte
@@ -173,7 +173,7 @@ async function download(): Promise<void> {
 <section class="take" aria-labelledby="{uid}-take">
   <p class="label" id="{uid}-take">Take it to a chat</p>
   <p class="data-note">Nothing leaves this device until you paste it.</p>
-  <div class="actions">
+  <div class="take-actions">
     <button type="button" class={quiet ? 'quiet' : 'go'} disabled={!ready} onclick={() => void copy()}>
       Copy prompt
       {#if !quiet}
@@ -398,7 +398,8 @@ async function download(): Promise<void> {
     color: var(--ink-3);
   }
 
-  .actions {
+  .take-actions {
+    margin-top: 18px;
     display: flex;
     flex-wrap: wrap;
     gap: 14px 26px;
```

`apps/web/src/components/reading/PasteBack.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/PasteBack.svelte b/apps/web/src/components/reading/PasteBack.svelte
index cb74c2c..ff80943 100644
--- a/apps/web/src/components/reading/PasteBack.svelte
+++ b/apps/web/src/components/reading/PasteBack.svelte
@@ -101,7 +101,7 @@ function again(): void {
   <p class="label" id="{uid}-back">Bring the reading back</p>
   <p class="data-note">It is checked here, against your chart. Nothing is sent anywhere.</p>
   {#if waiting.length > 1}
-    <fieldset class="which">
+    <fieldset class="answering">
       <legend>Which prompt does it answer?</legend>
       {#each waiting as record (record.id)}
         {@const line = readingLine(record)}
@@ -150,7 +150,7 @@ function again(): void {
           >{/if}
       </p>
       <Prose blocks={preview} facts={checked.facts} {place} {href} />
-      <div class="actions">
+      <div class="paste-actions">
         <button type="button" class="go" disabled={keeping} onclick={() => void keep()}>Keep it</button>
         <button type="button" class="quiet" onclick={again}>Paste again</button>
       </div>
@@ -187,7 +187,7 @@ function again(): void {
     color: var(--ink-3);
   }
 
-  .which {
+  .answering {
     display: grid;
     gap: 6px;
     margin: 0 0 22px;
@@ -195,11 +195,11 @@ function again(): void {
     border: 0;
   }
 
-  .which legend {
+  .answering legend {
     margin-bottom: 8px;
   }
 
-  .which label {
+  .answering label {
     display: flex;
     gap: 10px;
     align-items: baseline;
@@ -208,12 +208,12 @@ function again(): void {
     cursor: pointer;
   }
 
-  .which span {
+  .answering span {
     font-style: italic;
     color: var(--ink-3);
   }
 
-  .which input {
+  .answering input {
     accent-color: var(--arc);
   }
 
@@ -287,7 +287,8 @@ function again(): void {
     color: var(--error);
   }
 
-  .actions {
+  .paste-actions {
+    margin-top: 18px;
     display: flex;
     flex-wrap: wrap;
     gap: 14px 26px;
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/components/component-classes.test.ts src/components/reading src/components/profiles`
Expected: PASS. (336 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/component-classes.test.ts apps/web/src/components/profiles/ProfilesPage.svelte apps/web/src/components/reading/BackMatter.svelte apps/web/src/components/reading/FrontisChapter.svelte apps/web/src/components/reading/FrontisYear.svelte apps/web/src/components/reading/Menu.svelte apps/web/src/components/reading/PasteBack.svelte; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/component-classes.test.ts apps/web/src/components/profiles/ProfilesPage.svelte apps/web/src/components/reading/BackMatter.svelte apps/web/src/components/reading/FrontisChapter.svelte apps/web/src/components/reading/FrontisYear.svelte apps/web/src/components/reading/Menu.svelte apps/web/src/components/reading/PasteBack.svelte
git commit -m "fix(web): no component takes a class the site-wide stylesheet styles" -m "The home form's .actions and .confirm rules reached the reading page's and the profiles page's rows of the same names, giving each a margin it never asked for. Those rows, the Han characters' .han and the paste box's .which now have names of their own, each row keeping the space it showed, and the class guard covers every component folder and classes named in expressions." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 11: /chart's Reading link

"`/chart#<profile-id>` gains a 'Reading' link in its navigation" (spec §2.1); until now `/reading` was reached only by its address. The link goes to `/reading#<profile-id>` and shows, like Edit birth details, only for a chart the device keeps (`kept`): a chart a link carried (a payload) isn't in the store, so the reading page couldn't open it. It sits first among the quiet links, as the chart's next step. On a 390 px iPhone the extra word squeezed the profile switcher onto two lines, its underline against the page's heading, and past the gutter. Ruling: on phones the switcher stays one line and cuts a long name short with an ellipsis; the name is whole in the heading just below and in the button's accessible name. A test at 390 px pins it with a long label (real fonts or not, it wraps). Measured on the built site after: one line on all three projects, the switcher ending at the gutter on the iPhone. The e2e test follows the link from the chart to the reading page's menu. Left for the design review (Task 14): at 390 px "Tokyo test" shows as "Tok…", and the nav's empty spacer still costs one gap.

**Files:**
- Modify: `apps/web/src/components/chart/ChartNav.svelte`
- Modify: `apps/web/src/components/chart/ProfileSwitcher.svelte`
- Test: `apps/web/e2e/reading.spec.ts`, `apps/web/src/components/chart/ChartHeader.browser.test.ts`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: No new names: `ChartNav` shows the Reading link; `ProfileSwitcher` wraps the name in `.name`.

- [ ] **Step 1: Write the failing tests**

`apps/web/e2e/reading.spec.ts` (apply this change):

```diff
diff --git a/apps/web/e2e/reading.spec.ts b/apps/web/e2e/reading.spec.ts
index a0f1a2f..a110435 100644
--- a/apps/web/e2e/reading.spec.ts
+++ b/apps/web/e2e/reading.spec.ts
@@ -92,6 +92,17 @@ test('the skip link keeps the profile in the address, and a # naming another pro
   await expect(page.getByText('Your birth time is known only roughly')).toBeVisible();
 });
 
+test("the chart page's Reading link opens the profile's readings", async ({ page }) => {
+  // #given the seeded profile's chart
+  await seedProfile(page);
+  await page.goto(`/chart#${SEED_ID}`);
+  // #when its Reading link is followed
+  await page.getByRole('link', { name: 'Reading', exact: true }).click();
+  // #then the reading page opens on that profile's menu
+  await expect(page).toHaveURL(new RegExp(`/reading#${SEED_ID}$`));
+  await expect(page.getByRole('heading', { level: 1, name: 'A new reading' })).toBeVisible();
+});
+
 test("a note's link opens the chart with its placement lit", async ({ page }) => {
   await seedKept(page);
   await page.goto(`/reading#${SEED_ID}`);
```

`apps/web/src/components/chart/ChartHeader.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/chart/ChartHeader.browser.test.ts b/apps/web/src/components/chart/ChartHeader.browser.test.ts
index 7533a2d..824acf9 100644
--- a/apps/web/src/components/chart/ChartHeader.browser.test.ts
+++ b/apps/web/src/components/chart/ChartHeader.browser.test.ts
@@ -106,6 +106,36 @@ describe('the navigation', () => {
     expect(container.querySelector('a.edit')).toBeNull();
   });
 
+  it("links to the open profile's readings where the device keeps it, and not for a chart a link carried", async () => {
+    // #given the navigation of a chart the device keeps
+    const { rerender } = await render(ChartNav, { profile: profiles[0] ?? null, profiles, keeps: true, kept: true });
+    const reading = page.getByRole('link', { name: 'Reading', exact: true });
+    await expect.element(reading).toHaveAttribute('href', `/reading#${EXACT_ID}`);
+    // #when the chart is one a link carried, which the reading page can't open
+    await rerender({ kept: false });
+    // #then there is no link to its readings
+    expect(reading.elements()).toHaveLength(0);
+  });
+
+  it('keeps to one line on a phone, cutting a long profile name short rather than wrapping it', async () => {
+    // #given a phone's width, and a profile with a long name
+    const [width, height] = [innerWidth, innerHeight];
+    await page.viewport(390, 844);
+    try {
+      const long = { ...profileOf(EXACT), label: 'Grandmother, in Kyoto, 1931' };
+      const { container } = await render(ChartNav, { profile: long, profiles: [long], keeps: true, kept: true });
+      // #then the switcher stays one line high, every link and the switcher end inside the page, and its name is whole
+      const switcher = page.getByRole('button', { name: 'Profile: Grandmother, in Kyoto, 1931' }).element();
+      const size = Number.parseFloat(getComputedStyle(switcher).fontSize);
+      const ends = [...(container.querySelector('nav')?.children ?? [])].map(
+        (item) => item.getBoundingClientRect().right,
+      );
+      expect([switcher.getBoundingClientRect().height < size * 2, Math.max(...ends) <= 390]).toEqual([true, true]);
+    } finally {
+      await page.viewport(width, height);
+    }
+  });
+
   it('leaves editing out for a chart a link carried, and links the device’s own profiles by their IDs', async () => {
     const { container } = await render(ChartNav, { profile: profiles[0] ?? null, profiles, keeps: true, kept: false });
     await page.getByRole('button', { name: 'Profile: Tokyo test' }).click();
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/chart/ChartHeader.browser.test.ts && pnpm build && pnpm exec playwright test e2e/reading.spec.ts -g "Reading link"`
Expected: FAIL: no Reading link; at 390 px the switcher wraps (two lines) and ends past the page.

- [ ] **Step 3: Write the code**

`apps/web/src/components/chart/ChartNav.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/chart/ChartNav.svelte b/apps/web/src/components/chart/ChartNav.svelte
index 9a18d2a..1581aa8 100644
--- a/apps/web/src/components/chart/ChartNav.svelte
+++ b/apps/web/src/components/chart/ChartNav.svelte
@@ -3,7 +3,10 @@ import { MARK_PATHS, MARK_SUN, MARK_VIEW_BOX } from '../../lib/mark';
 import type { Profile } from '../../lib/storage/profiles';
 import ProfileSwitcher from './ProfileSwitcher.svelte';
 
-/** `keeps`: the device keeps profiles. `kept`: the open chart is one of them, so its birth details can be edited. */
+/**
+ * `keeps`: the device keeps profiles. `kept`: the open chart is one of them, so its birth details can be edited and
+ * its readings opened (spec §2.1: the chart page gains a "Reading" link).
+ */
 type Props = { profile: Profile | null; profiles: readonly Profile[]; keeps: boolean; kept: boolean };
 let { profile, profiles, keeps, kept }: Props = $props();
 </script>
@@ -19,7 +22,10 @@ let { profile, profiles, keeps, kept }: Props = $props();
     </svg>yuhd
   </a>
   <span class="space"></span>
-  {#if profile && kept}<a class="quiet edit" data-sky-text href={`/#edit-${profile.id}`}>Edit birth details</a>{/if}
+  {#if profile && kept}
+    <a class="quiet" data-sky-text href={`/reading#${profile.id}`}>Reading</a>
+    <a class="quiet edit" data-sky-text href={`/#edit-${profile.id}`}>Edit birth details</a>
+  {/if}
   <a class="quiet" data-sky-text href="/profiles">Your profiles</a>
   {#if profile}<ProfileSwitcher current={profile} {profiles} {keeps} />{/if}
 </nav>
```

`apps/web/src/components/chart/ProfileSwitcher.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/chart/ProfileSwitcher.svelte b/apps/web/src/components/chart/ProfileSwitcher.svelte
index 3852de4..8450faf 100644
--- a/apps/web/src/components/chart/ProfileSwitcher.svelte
+++ b/apps/web/src/components/chart/ProfileSwitcher.svelte
@@ -43,7 +43,7 @@ $effect(() => {
     aria-controls="{uid}-list"
     onclick={() => (open = !open)}
   >
-    <span class="visually-hidden">Profile: </span>{displayName(current)}
+    <span class="visually-hidden">Profile: </span><span class="name">{displayName(current)}</span>
     <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
       <path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" stroke-width="1.4" />
     </svg>
@@ -119,4 +119,22 @@ $effect(() => {
   a[aria-current='page'] {
     color: var(--arc);
   }
+
+  /* On a phone the navigation holds one line: a long name is cut short here, and is whole in the page's heading. */
+  @media (max-width: 860px) {
+    .switcher {
+      min-width: 0;
+    }
+
+    .switch {
+      max-width: 100%;
+    }
+
+    .name {
+      min-width: 0;
+      overflow: hidden;
+      white-space: nowrap;
+      text-overflow: ellipsis;
+    }
+  }
 </style>
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/chart/ChartHeader.browser.test.ts && pnpm build && pnpm exec playwright test e2e/reading.spec.ts -g "Reading link"`
Expected: PASS. (28 tests in this run, then 3 e2e runs)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/e2e/reading.spec.ts apps/web/src/components/chart/ChartHeader.browser.test.ts apps/web/src/components/chart/ChartNav.svelte apps/web/src/components/chart/ProfileSwitcher.svelte; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/e2e/reading.spec.ts apps/web/src/components/chart/ChartHeader.browser.test.ts apps/web/src/components/chart/ChartNav.svelte apps/web/src/components/chart/ProfileSwitcher.svelte
git commit -m "feat(web): the chart page links to the profile's readings" -m "/chart gains its Reading link (spec 2.1), for a chart the device keeps: one a link carried has no readings to open. On a phone the navigation stays one line: the profile switcher cuts a long name short, whole in the page's heading below it, rather than wrapping into it." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 12: Lighthouse for /reading, and its CI budgets

"Lighthouse runs `/reading` with a seeded profile and a kept reading: performance at least 90 on the reference phone and accessibility at least 95. On CI it is held instead to paint and layout budgets, like `/chart`, set at Part 1's finish from its first measured runs" (spec §8.3). The seed's kept reading is Opus's reading of the seed chart from the prompt evals, which the 3b comps show (`lighthouse/seed-reading.md`, taken from `docs/design/3b-reading/data.js`), answering the exact prompt snapshot it was asked with; its IDs are the 64 tags it cites, all of which the chart lists, and the seed-device test holds both true. `seed.cjs` puts it beside the profile for `/reading` URLs only (`putReading`, which the e2e helpers now use too). Measured here, on the reference machine (CPU slowed 4x, as the script does): three runs of `/reading` scored 1.00 and 1.00, with a 75 to 105 ms first paint, 247 to 307 ms largest paint, 203 to 246 ms speed index and 0.001 layout shift; its final screenshot shows the kept reading open as a book. Ruling on the CI budgets: no CI run of `/reading` exists before this is pushed, so they are set from these medians with the room `/chart` has (it ran 1.5 to 1.8 times slower on the runners than here): first paint 400 ms, largest paint 900 ms, speed index 700 ms, layout shift 0.1, as errors; the score and blocking time warn. The first CI run after the push is read, and a budget it misses is set from its medians (the finish step). Each scored page now has its own budgets, keyed by its config's URL pattern (`CI_HOME`, `CI_SEEDED`), and a page scored with none fails at once on CI rather than going unmeasured.

**Files:**
- Create: `apps/web/lighthouse/seed-reading.md`
- Modify: `apps/web/lighthouse/seed-device.ts`
- Modify: `apps/web/lighthouse/seed.cjs`
- Modify: `apps/web/lighthouserc.seeded.json`
- Modify: `apps/web/scripts/lighthouse.ts`
- Test: `apps/web/e2e/helpers.ts`, `apps/web/lighthouse/lighthouserc-seeded.test.ts`, `apps/web/lighthouse/seed-device.test.ts`, `apps/web/scripts/lighthouse.test.ts`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: `SEED_READING_ID`, `seedReading()`, `putReading(record)` in `lighthouse/seed-device.ts`; `CI_READING_BUDGETS`, `CiBudgets`, `CI_HOME`, `CI_SEEDED` in `scripts/lighthouse.ts` (`ciConfigFor` takes `CiBudgets`).

- [ ] **Step 1: Write the failing tests**

`apps/web/e2e/helpers.ts` (apply this change):

```diff
diff --git a/apps/web/e2e/helpers.ts b/apps/web/e2e/helpers.ts
index 263ea63..36e6e9d 100644
--- a/apps/web/e2e/helpers.ts
+++ b/apps/web/e2e/helpers.ts
@@ -1,5 +1,5 @@
 import { type BrowserContext, test as base, type Page } from '@playwright/test';
-import { putSeed, type SeedRecord, seedRecord } from '../lighthouse/seed-device';
+import { putReading, putSeed, type SeedRecord, seedRecord } from '../lighthouse/seed-device';
 
 export { SEED_ID, UNCHARTED_SEED_ID } from '../lighthouse/seed-device';
 
@@ -77,24 +77,8 @@ export async function seedRoughProfile(page: Page): Promise<void> {
 }
 
 /** Keeps a reading on the device beside the seeded profiles, as /reading keeps one (IndexedDB version 2). */
-export async function seedReading(page: Page, reading: Record<string, unknown>): Promise<void> {
-  await page.evaluate(
-    (record) =>
-      new Promise<void>((resolve, reject) => {
-        const open = indexedDB.open('yuhd', 2);
-        open.onerror = () => reject(open.error);
-        open.onsuccess = () => {
-          const transaction = open.result.transaction('readings', 'readwrite');
-          transaction.objectStore('readings').put(record);
-          transaction.oncomplete = () => {
-            open.result.close();
-            resolve();
-          };
-          transaction.onerror = () => reject(transaction.error);
-        };
-      }),
-    reading,
-  );
+export async function seedReading(page: Page, reading: SeedRecord): Promise<void> {
+  await page.evaluate(putReading, reading);
 }
 
 /** Where a test's policies send their violation reports; the watch catches them before they leave the browser. */
```

`apps/web/lighthouse/lighthouserc-seeded.test.ts` (apply this change):

```diff
diff --git a/apps/web/lighthouse/lighthouserc-seeded.test.ts b/apps/web/lighthouse/lighthouserc-seeded.test.ts
index 01df2d9..7272c29 100644
--- a/apps/web/lighthouse/lighthouserc-seeded.test.ts
+++ b/apps/web/lighthouse/lighthouserc-seeded.test.ts
@@ -24,6 +24,7 @@ describe('the seeded Lighthouse config', () => {
   it.each([
     ['/profiles', 'http://localhost:4419/profiles'],
     ['/chart', 'http://localhost:4419/chart#00000000-0000-4000-8000-000000000001'],
+    ['/reading', 'http://localhost:4419/reading#00000000-0000-4000-8000-000000000001'],
   ])('holds the layout shift on %s to at most 0.1, at the median of its runs', (_page, address) => {
     const shift = config.ci.assert.assertMatrix
       .filter((entry) => new RegExp(entry.matchingUrlPattern).test(address))
@@ -32,6 +33,17 @@ describe('the seeded Lighthouse config', () => {
     expect(shift).toEqual(['error', { maxNumericValue: 0.1, aggregationMethod: 'median' }]);
   });
 
+  it("holds /reading, seeded with a kept reading, to the spec's performance floor at the median of its runs", () => {
+    // #given the reading page of the seeded profile, which spec 8.3 holds to 90 on the reference phone
+    const address = 'http://localhost:4419/reading#00000000-0000-4000-8000-000000000001';
+    const score = config.ci.assert.assertMatrix
+      .filter((entry) => new RegExp(entry.matchingUrlPattern).test(address))
+      .map((entry) => entry.assertions['categories:performance'])
+      .find((assertion) => assertion !== undefined);
+    // #then it is listed, and its score is held at 0.9
+    expect([url.includes(address), score]).toEqual([true, ['error', { minScore: 0.9, aggregationMethod: 'median' }]]);
+  });
+
   it('lists every URL three times, once per run', () => {
     const listings = new Map<string, number>();
     for (const listed of url) listings.set(listed, (listings.get(listed) ?? 0) + 1);
```

`apps/web/lighthouse/seed-device.test.ts` (apply this change):

```diff
diff --git a/apps/web/lighthouse/seed-device.test.ts b/apps/web/lighthouse/seed-device.test.ts
index e9f0134..68b4d5f 100644
--- a/apps/web/lighthouse/seed-device.test.ts
+++ b/apps/web/lighthouse/seed-device.test.ts
@@ -1,10 +1,24 @@
 import 'fake-indexeddb/auto';
+import { readFileSync } from 'node:fs';
+import type { ChartEnvelope, TimingReport } from '@yuhd/engine';
 import { ENGINE_VERSION } from '@yuhd/engine/version';
 import { IDBFactory } from 'fake-indexeddb';
 import { openDB } from 'idb';
 import { beforeEach, describe, expect, it } from 'vitest';
+import exactJson from '../src/lib/chart/fixtures/exact.json';
+import { readingIds } from '../src/lib/reading/citations.ts';
+import timingJson from '../src/lib/reading/fixtures/exact-timing-1y.json';
+import { PROMPT_VERSION } from '../src/lib/reading/prompt.ts';
 import { openProfileStore } from '../src/lib/storage/profiles.ts';
-import { putSeed, SEED_ID, seedRecord, UNCHARTED_SEED_ID } from './seed-device.ts';
+import {
+  putReading,
+  putSeed,
+  SEED_ID,
+  SEED_READING_ID,
+  seedReading,
+  seedRecord,
+  UNCHARTED_SEED_ID,
+} from './seed-device.ts';
 
 type DatabaseShape = { name: string; version: number; stores: string[] };
 
@@ -55,3 +69,41 @@ describe('putSeed', () => {
     expect(seeded).toEqual(await databasesOnDevice());
   });
 });
+
+describe('seedReading', () => {
+  const reading = seedReading() as unknown as {
+    profileId: string;
+    state: string;
+    prompt: string;
+    promptVersion: number;
+    ids: string[];
+    text: string;
+  };
+
+  it('keeps a reading of the seed profile answering the exact prompt snapshot, as this prompt version writes it', () => {
+    const snapshot = readFileSync(new URL('../src/lib/reading/__prompts__/exact.md', import.meta.url), 'utf8');
+    expect([reading.profileId, reading.state, reading.prompt === snapshot, reading.promptVersion]).toEqual([
+      SEED_ID,
+      'kept',
+      true,
+      PROMPT_VERSION,
+    ]);
+  });
+
+  it('cites only placements the chart lists, so every tag in it is found, as in a real kept reading', () => {
+    // #given every ID the engine lists for the seed's chart and the snapshot's year
+    const valid = new Set(readingIds(exactJson as unknown as ChartEnvelope, timingJson as unknown as TimingReport));
+    // #then every tag the reading cites is one, and its IDs are those tags
+    const cited = [...new Set([...reading.text.matchAll(/⟦([^⟧]*)⟧/g)].map((m) => m[1]))];
+    expect([cited.length > 40, cited.filter((id) => !valid.has(id ?? '')), reading.ids]).toEqual([true, [], cited]);
+  });
+});
+
+describe('putReading', () => {
+  it("keeps the reading where the site's profile store reads a profile's readings", async () => {
+    await putSeed(seedRecord());
+    await putReading(seedReading());
+    const store = await openProfileStore();
+    expect((await store.readings(SEED_ID)).map((r) => r.id)).toEqual([SEED_READING_ID]);
+  });
+});
```

`apps/web/scripts/lighthouse.test.ts` (apply this change):

```diff
diff --git a/apps/web/scripts/lighthouse.test.ts b/apps/web/scripts/lighthouse.test.ts
index 2ba7870..67cef8d 100644
--- a/apps/web/scripts/lighthouse.test.ts
+++ b/apps/web/scripts/lighthouse.test.ts
@@ -2,7 +2,10 @@ import { readFileSync } from 'node:fs';
 import { describe, expect, it } from 'vitest';
 import {
   CI_CHART_BUDGETS,
+  CI_HOME,
   CI_HOME_BUDGETS,
+  CI_READING_BUDGETS,
+  CI_SEEDED,
   ciConfigFor,
   cpuSlowdownFor,
   type LhciConfig,
@@ -42,7 +45,7 @@ describe('the home run on CI', () => {
   it('keeps the spec’s performance floor of 0.9 for the home page on the reference machine', () => {
     // #when the script runs away from CI
     // #then the home page is held to its score, as the 3a spec asks of the reference phone
-    expect(homeAssertions(ciConfigFor(config, false, CI_HOME_BUDGETS))).toEqual({
+    expect(homeAssertions(ciConfigFor(config, false, CI_HOME))).toEqual({
       'categories:performance': ['error', { minScore: 0.9 }],
     });
   });
@@ -50,7 +53,7 @@ describe('the home run on CI', () => {
   it('holds the home page to the paint and layout budgets on a runner, and only warns on its score and blocking time', () => {
     // #given a runner without a GPU, whose blocking time swings with its hardware while paint timings hold
     // #then the steady metrics fail the build and the swinging ones are reported
-    expect(homeAssertions(ciConfigFor(config, true, CI_HOME_BUDGETS))).toEqual(CI_HOME_BUDGETS);
+    expect(homeAssertions(ciConfigFor(config, true, CI_HOME))).toEqual(CI_HOME_BUDGETS);
   });
 
   it('budgets first paint, largest paint, speed index and layout shift as errors', () => {
@@ -66,7 +69,7 @@ describe('the home run on CI', () => {
   });
 
   it('leaves the accessibility floor where it is on a runner', () => {
-    expect(accessibility(ciConfigFor(config, true, CI_HOME_BUDGETS))).toEqual(accessibility(config));
+    expect(accessibility(ciConfigFor(config, true, CI_HOME))).toEqual(accessibility(config));
   });
 });
 
@@ -81,13 +84,13 @@ describe('the seeded run on CI', () => {
   it('keeps the spec’s performance floor of 0.9 for /chart on the reference machine', () => {
     // #when the script runs away from CI
     // #then /chart is held to its score, as the 3a spec asks of the reference phone
-    expect(chart(ciConfigFor(config, false, CI_CHART_BUDGETS))).toEqual(chart(config));
+    expect(chart(ciConfigFor(config, false, CI_SEEDED))).toEqual(chart(config));
   });
 
   it('holds /chart to the paint and layout budgets on a runner, and only warns on its score and blocking time', () => {
     // #given a runner without a GPU, where /chart's blocking time swings while its paint timings hold
     // #then the steady metrics fail the build and the swinging ones are reported
-    expect(chart(ciConfigFor(config, true, CI_CHART_BUDGETS))).toEqual(CI_CHART_BUDGETS);
+    expect(chart(ciConfigFor(config, true, CI_SEEDED))).toEqual(CI_CHART_BUDGETS);
   });
 
   it('budgets /chart’s first paint, largest paint, speed index and layout shift as errors, by the median run', () => {
@@ -102,8 +105,37 @@ describe('the seeded run on CI', () => {
     ]);
   });
 
+  const reading = (c: LhciConfig) => assertionsFor(c, '.*/reading.*');
+
+  it('keeps the spec’s performance floor of 0.9 for /reading on the reference machine', () => {
+    expect(reading(ciConfigFor(config, false, CI_SEEDED))).toEqual(reading(config));
+  });
+
+  it('holds /reading to its own paint and layout budgets on a runner, and only warns on its score and blocking time', () => {
+    expect(reading(ciConfigFor(config, true, CI_SEEDED))).toEqual(CI_READING_BUDGETS);
+  });
+
+  it('budgets /reading’s first paint, largest paint, speed index and layout shift as errors, by the median run', () => {
+    // #given its medians on the reference machine (91 ms, 284 ms, 231 ms, 0.001) and /chart's room on the runners
+    const errors = Object.entries(CI_READING_BUDGETS)
+      .filter(([, [level]]) => level === 'error')
+      .map(([audit, [, options]]) => [audit, options['maxNumericValue'], options['aggregationMethod']]);
+    expect(errors).toEqual([
+      ['first-contentful-paint', 400, 'median'],
+      ['largest-contentful-paint', 900, 'median'],
+      ['speed-index', 700, 'median'],
+      ['cumulative-layout-shift', 0.1, 'median'],
+    ]);
+  });
+
+  it('fails at once on a runner when a page is scored with no budgets of its own', () => {
+    expect(() => ciConfigFor(config, true, { '.*/chart.*': CI_CHART_BUDGETS })).toThrow(
+      '.*/reading.* is scored for performance but has no CI budgets',
+    );
+  });
+
   it('leaves /profiles and every accessibility floor where they are on a runner', () => {
-    const onCi = ciConfigFor(config, true, CI_CHART_BUDGETS);
+    const onCi = ciConfigFor(config, true, CI_SEEDED);
     expect([assertionsFor(onCi, '.*/profiles$'), assertionsFor(onCi, '.*')]).toEqual([
       assertionsFor(config, '.*/profiles$'),
       assertionsFor(config, '.*'),
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node lighthouse/ scripts/lighthouse.test.ts && pnpm build && pnpm exec lhci autorun --config=./lighthouserc.seeded.json --collect.settings.throttling.cpuSlowdownMultiplier=4`
Expected: FAIL: `seedReading` is not a function; `/reading` isn't listed or scored; `CI_READING_BUDGETS` and per-page budgets missing.

- [ ] **Step 3: Write the code**

`apps/web/lighthouse/seed-device.ts` (apply this change):

```diff
diff --git a/apps/web/lighthouse/seed-device.ts b/apps/web/lighthouse/seed-device.ts
index abbdf60..7f9102b 100644
--- a/apps/web/lighthouse/seed-device.ts
+++ b/apps/web/lighthouse/seed-device.ts
@@ -5,6 +5,9 @@ export const SEED_ID = '00000000-0000-4000-8000-000000000001';
 /** The same birth kept with no chart yet, as the home page keeps a new one: `/chart#<UNCHARTED_SEED_ID>` computes it. */
 export const UNCHARTED_SEED_ID = '00000000-0000-4000-8000-000000000002';
 
+/** The seed profile's kept reading's ID. */
+export const SEED_READING_ID = '00000000-0000-4000-8000-0000000000a1';
+
 export type SeedRecord = { id: string } & Record<string, unknown>;
 
 function readJson(path: string): unknown {
@@ -24,6 +27,44 @@ export function seedRecord({ chart = true }: { chart?: boolean } = {}): SeedReco
   return { ...profile, id: SEED_ID, envelope: readJson('../src/lib/chart/fixtures/exact.json') };
 }
 
+/**
+ * A kept reading of the seed profile, as /reading opens it for a returning visitor: Opus's reading of this chart from
+ * the prompt evals (seed-reading.md; the 3b comps show it), answering the exact prompt snapshot it was asked with. Its
+ * IDs are the tags it cites, every one of which the chart lists (the seed-device test holds that true).
+ */
+export function seedReading(): SeedRecord {
+  const { input, envelope } = seedRecord() as SeedRecord & {
+    input: unknown;
+    envelope: { engine: { version: string } };
+  };
+  const text = readFileSync(new URL('./seed-reading.md', import.meta.url), 'utf8');
+  return {
+    id: SEED_READING_ID,
+    profileId: SEED_ID,
+    createdAt: '2026-12-18T00:00:00.000Z',
+    state: 'kept',
+    keptAt: '2026-12-18T00:12:00.000Z',
+    request: {
+      ticks: ['gifts', 'chapter', 'year'],
+      voice: 'gentle',
+      question: 'Why do I keep starting over?',
+      child: false,
+    },
+    promptDate: '2026-12-18',
+    asOfUtc: '2026-12-18T00:00:00Z',
+    promptVersion: 1,
+    engineVersion: envelope.engine.version,
+    input,
+    conventions: {},
+    prompt: readFileSync(new URL('../src/lib/reading/__prompts__/exact.md', import.meta.url), 'utf8'),
+    source: { path: 'copy' },
+    text,
+    ids: [...new Set([...text.matchAll(/⟦([^⟧]*)⟧/g)].map((m) => m[1]))],
+    thread: [],
+    stoppedEarly: false,
+  };
+}
+
 /**
  * Keeps a record in the site's IndexedDB as the active profile. It runs in the page, sent by Playwright's or
  * puppeteer's `evaluate`, so it uses nothing from this module.
@@ -50,3 +91,20 @@ export function putSeed(record: SeedRecord): Promise<void> {
     };
   });
 }
+
+/** Keeps a reading in the site's IndexedDB, after putSeed has made it. Like putSeed, it runs in the page. */
+export function putReading(record: SeedRecord): Promise<void> {
+  return new Promise<void>((resolve, reject) => {
+    const open = indexedDB.open('yuhd', 2);
+    open.onerror = () => reject(open.error);
+    open.onsuccess = () => {
+      const transaction = open.result.transaction('readings', 'readwrite');
+      transaction.objectStore('readings').put(record);
+      transaction.oncomplete = () => {
+        open.result.close();
+        resolve();
+      };
+      transaction.onerror = () => reject(transaction.error);
+    };
+  });
+}
```

`apps/web/lighthouse/seed-reading.md`: Opus's reading of the seed chart, as the comps carry it (9 KB; extract it, don't retype it):

```bash
python3 - <<'EOF'
import json
s = open('docs/design/3b-reading/data.js').read()
line = next(l for l in s.split('\n') if l.startswith('window.READING = '))
data = json.loads(line[len('window.READING = '):].rstrip(';'))
open('apps/web/lighthouse/seed-reading.md', 'w').write(data['readings']['opus']['text'].rstrip('\n') + '\n')
EOF
```

It starts `# The Deer Who Builds a House`, runs to 9,140 bytes, and cites 77 tags (64 distinct).

`apps/web/lighthouse/seed.cjs` (apply this change):

```diff
diff --git a/apps/web/lighthouse/seed.cjs b/apps/web/lighthouse/seed.cjs
index 5dedc4d..d30601e 100644
--- a/apps/web/lighthouse/seed.cjs
+++ b/apps/web/lighthouse/seed.cjs
@@ -1,15 +1,16 @@
 /**
  * Lighthouse CI runs this before auditing each URL: it keeps one synthetic profile in the site's IndexedDB, so
- * /profiles and /chart are measured as a returning visitor sees them. `/chart#<UNCHARTED_SEED_ID>` gets the same birth
+ * /profiles, /chart and /reading are measured as a returning visitor sees them; /reading also gets a kept reading. `/chart#<UNCHARTED_SEED_ID>` gets the same birth
  * with no chart yet, as a first open from the home page finds it; every other URL gets the chart this engine computes.
  * Lighthouse CI calls this once per listed URL, not once per run, and /chart keeps the chart it computes, so
  * lighthouserc.seeded.json lists each URL once per run: every run starts from a fresh seed.
  * The seeding is the e2e tests' own (seed-device.ts); Node strips its types on import.
  */
 module.exports = async (browser, context) => {
-  const { putSeed, seedRecord, UNCHARTED_SEED_ID } = await import('./seed-device.ts');
+  const { putReading, putSeed, seedReading, seedRecord, UNCHARTED_SEED_ID } = await import('./seed-device.ts');
   const page = await browser.newPage();
   await page.goto(new URL('/gone', context.url).href);
   await page.evaluate(putSeed, seedRecord({ chart: new URL(context.url).hash !== `#${UNCHARTED_SEED_ID}` }));
+  if (new URL(context.url).pathname === '/reading') await page.evaluate(putReading, seedReading());
   await page.close();
 };
```

`apps/web/lighthouserc.seeded.json` (apply this change):

```diff
diff --git a/apps/web/lighthouserc.seeded.json b/apps/web/lighthouserc.seeded.json
index cf49354..d7cfbec 100644
--- a/apps/web/lighthouserc.seeded.json
+++ b/apps/web/lighthouserc.seeded.json
@@ -12,7 +12,10 @@
         "http://localhost:4419/chart#00000000-0000-4000-8000-000000000001",
         "http://localhost:4419/chart#00000000-0000-4000-8000-000000000002",
         "http://localhost:4419/chart#00000000-0000-4000-8000-000000000002",
-        "http://localhost:4419/chart#00000000-0000-4000-8000-000000000002"
+        "http://localhost:4419/chart#00000000-0000-4000-8000-000000000002",
+        "http://localhost:4419/reading#00000000-0000-4000-8000-000000000001",
+        "http://localhost:4419/reading#00000000-0000-4000-8000-000000000001",
+        "http://localhost:4419/reading#00000000-0000-4000-8000-000000000001"
       ],
       "numberOfRuns": 1,
       "puppeteerScript": "./lighthouse/seed.cjs",
@@ -33,6 +36,13 @@
             "cumulative-layout-shift": ["error", { "maxNumericValue": 0.1, "aggregationMethod": "median" }]
           }
         },
+        {
+          "matchingUrlPattern": ".*/reading.*",
+          "assertions": {
+            "categories:performance": ["error", { "minScore": 0.9, "aggregationMethod": "median" }],
+            "cumulative-layout-shift": ["error", { "maxNumericValue": 0.1, "aggregationMethod": "median" }]
+          }
+        },
         {
           "matchingUrlPattern": ".*/profiles$",
           "assertions": {
```

`apps/web/scripts/lighthouse.ts` (apply this change):

```diff
diff --git a/apps/web/scripts/lighthouse.ts b/apps/web/scripts/lighthouse.ts
index 899eda4..7ed9643 100644
--- a/apps/web/scripts/lighthouse.ts
+++ b/apps/web/scripts/lighthouse.ts
@@ -56,19 +56,48 @@ export const CI_CHART_BUDGETS: Record<string, Assertion> = {
   'cumulative-layout-shift': ['error', { maxNumericValue: 0.1, aggregationMethod: 'median' }],
 };
 
-/** A run's config: as written on the reference machine, and on a runner with these budgets for each scored page. */
-export function ciConfigFor<T extends LhciConfig>(config: T, onCi: boolean, budgets: Record<string, Assertion>): T {
+/**
+ * What CI holds /reading to in place of its performance score, as /chart (spec 8.3: "set at Part 1's finish from its
+ * first measured runs"). Its medians on the reference machine, seeded with a kept reading, were a 91 ms first paint,
+ * a 284 ms largest paint, a 231 ms speed index and a 0.001 layout shift (score 1.00); /chart ran 1.5 to 1.8 times
+ * slower on the runners than here, so these leave it /chart's room above that. The first runs on CI check them.
+ */
+export const CI_READING_BUDGETS: Record<string, Assertion> = {
+  'categories:performance': ['warn', { minScore: 0.9, aggregationMethod: 'median' }],
+  'total-blocking-time': ['warn', { maxNumericValue: 200, aggregationMethod: 'median' }],
+  'first-contentful-paint': ['error', { maxNumericValue: 400, aggregationMethod: 'median' }],
+  'largest-contentful-paint': ['error', { maxNumericValue: 900, aggregationMethod: 'median' }],
+  'speed-index': ['error', { maxNumericValue: 700, aggregationMethod: 'median' }],
+  'cumulative-layout-shift': ['error', { maxNumericValue: 0.1, aggregationMethod: 'median' }],
+};
+
+/** Each scored page's CI budgets, by the URL pattern its assertions match in its run's config. */
+export type CiBudgets = Readonly<Record<string, Record<string, Assertion>>>;
+export const CI_HOME: CiBudgets = { 'http://localhost:4419/$': CI_HOME_BUDGETS };
+export const CI_SEEDED: CiBudgets = { '.*/chart.*': CI_CHART_BUDGETS, '.*/reading.*': CI_READING_BUDGETS };
+
+/**
+ * A run's config: as written on the reference machine, and on a runner with each scored page's own budgets in place
+ * of its score. A page scored with no budgets fails at once, rather than going unmeasured on CI.
+ */
+export function ciConfigFor<T extends LhciConfig>(config: T, onCi: boolean, budgets: CiBudgets): T {
   if (!onCi) return config;
   const assertMatrix = config.ci.assert.assertMatrix.map((entry) => {
     if (!entry.assertions['categories:performance']) return entry;
+    const own = budgets[entry.matchingUrlPattern];
+    if (!own) {
+      throw new Error(
+        `${entry.matchingUrlPattern} is scored for performance but has no CI budgets: add them to scripts/lighthouse.ts`,
+      );
+    }
     const { 'categories:performance': _score, ...others } = entry.assertions;
-    return { ...entry, assertions: { ...others, ...budgets } };
+    return { ...entry, assertions: { ...others, ...own } };
   });
   return { ...config, ci: { ...config.ci, assert: { ...config.ci.assert, assertMatrix } } };
 }
 
 /** Writes a run's config, as CI is to hold it, where lhci can read it. */
-function writeConfig(file: string, onCi: boolean, budgets: Record<string, Assertion>): string {
+function writeConfig(file: string, onCi: boolean, budgets: CiBudgets): string {
   const path = join(mkdtempSync(join(tmpdir(), 'yuhd-lighthouse-')), 'lighthouserc.json');
   writeFileSync(path, JSON.stringify(ciConfigFor(JSON.parse(readFileSync(file, 'utf8')), onCi, budgets)));
   return path;
@@ -98,10 +127,10 @@ if (import.meta.main) {
   const onCi = Boolean(process.env['CI']);
   if (onCi) {
     console.log(
-      'On CI, without a GPU: holding / and /chart to paint and layout budgets, and warning on their scores and blocking time.',
+      'On CI, without a GPU: holding /, /chart and /reading to paint and layout budgets, and warning on their scores and blocking time.',
     );
   }
   const throttle = `--collect.settings.throttling.cpuSlowdownMultiplier=${slowdown}`;
-  lhci(['autorun', `--config=${writeConfig('./lighthouserc.json', onCi, CI_HOME_BUDGETS)}`, throttle]);
-  lhci(['autorun', `--config=${writeConfig('./lighthouserc.seeded.json', onCi, CI_CHART_BUDGETS)}`, throttle]);
+  lhci(['autorun', `--config=${writeConfig('./lighthouserc.json', onCi, CI_HOME)}`, throttle]);
+  lhci(['autorun', `--config=${writeConfig('./lighthouserc.seeded.json', onCi, CI_SEEDED)}`, throttle]);
 }
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node lighthouse/ scripts/lighthouse.test.ts && pnpm build && pnpm exec lhci autorun --config=./lighthouserc.seeded.json --collect.settings.throttling.cpuSlowdownMultiplier=4`
Expected: PASS; the seeded autorun passes every assertion, `/reading` at 1.00 and 1.00. (31 tests in this run, then the seeded Lighthouse run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/e2e/helpers.ts apps/web/lighthouse/lighthouserc-seeded.test.ts apps/web/lighthouse/seed-device.test.ts apps/web/lighthouse/seed-device.ts apps/web/lighthouse/seed.cjs apps/web/lighthouserc.seeded.json apps/web/scripts/lighthouse.test.ts apps/web/scripts/lighthouse.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/e2e/helpers.ts apps/web/lighthouse/lighthouserc-seeded.test.ts apps/web/lighthouse/seed-device.test.ts apps/web/lighthouse/seed-device.ts apps/web/lighthouse/seed-reading.md apps/web/lighthouse/seed.cjs apps/web/lighthouserc.seeded.json apps/web/scripts/lighthouse.test.ts apps/web/scripts/lighthouse.ts
git commit -m "test(web): Lighthouse measures /reading with a kept reading, and CI budgets it" -m "The seeded run now opens /reading on the seed profile with a kept reading (Opus's reading of it from the evals, answering the exact prompt snapshot) and holds it to the spec's floors (spec 8.3): on the reference machine it scored 1.00 for performance and accessibility. On CI each scored page has its own paint and layout budgets; /reading's leave /chart's room above its medians here, and a scored page with none fails at once." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 13: The overview, PRODUCT.md and the README

Spec §1.2 lists four changes to the overview, and says PRODUCT.md and the overview are updated to match; neither has been yet, so they are made here, in place, as phase 3a amended the overview: at most three ticks on every path (with the spec's reason); child mode from age alone, under 16 on the prompt's date; a reading for another adult's profile written to that person as "you" (the "Not doing" row's open question, now answered); the Download carrying the three chart images, with "Copy chart image" and the single text-and-image paste test dropped; follow-up threads kept inside each reading. PRODUCT.md takes the same changes where it states them. The README, until now a line and a link, says what the site does at Part 1's ship (each page, and that charts, profiles and readings stay on the device while page views are counted without cookies, as PRODUCT.md says) and how to work on it, with the repository's own commands. Every claim was checked against the code (for one: `/chart` writes "Holds if your birth time is right within…"); the own-key path and free readings, still to come, are not claimed.

**Files:**
- Modify: `PRODUCT.md`
- Modify: `README.md`
- Modify: `docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: No code.

- [ ] **Step 1: Make the changes**

`PRODUCT.md` (apply this change):

```diff
diff --git a/PRODUCT.md b/PRODUCT.md
index fd62ac7..bc30c41 100644
--- a/PRODUCT.md
+++ b/PRODUCT.md
@@ -13,7 +13,7 @@ Astro. The site builds to static output served by Cloudflare Workers with static
 ## Users
 
 - **Primary:** people curious about themselves who are drawn to subtle-energy and astrological traditions. They arrive mostly on phones. Their job is to understand who they are and why this season of life feels the way it does, through their birth moment.
-- **Parents** reading for a child under about 16 (child mode). The reading speaks to the parent.
+- **Parents** reading for a child under 16 (child mode, from the child's age alone). The reading speaks to the parent.
 - **Practitioners** who need the conventions stated and switchable (ayanamsa, node, day rollover).
 - **Secondary:** developers and the open-source crowd, arriving through GitHub and Hacker News. Their job is to check the math, read the code and judge whether to trust it.
 
@@ -37,7 +37,7 @@ Success means:
 ## Operating Context
 
 - Visitors enter birth details on a phone, confirm the time zone reading, and see three charts with plain-language meanings.
-- They take the prompt to ChatGPT, Claude or Gemini, connect their own provider (including local models), or claim a free reading by email sign-in code.
+- They take the prompt to ChatGPT, Claude or Gemini (or download it with the three charts' images), connect their own provider (including local models), or claim a free reading by email sign-in code.
 - Readings are kept on the device in profiles, exported as `.yuhd` files, printed to PDF as a keepsake, or emailed to themselves on request.
 - Developers read the specs and source on GitHub and run the golden tests.
 
@@ -47,7 +47,7 @@ Success means:
 
 **v1.1:** astrocartography; the public reference library (one page per gate, nakshatra, day master and channel).
 
-**Not doing:** accounts; storing charts or readings on our servers; readings framed as about another adult (profiles may hold anyone's birth details; phase 3b decides how readings treat them); payments in v1; celebrity pages.
+**Not doing:** accounts; storing charts or readings on our servers; readings framed as about another adult (profiles may hold anyone's birth details, and a reading for another adult's profile is written to that person as "you"); payments in v1; celebrity pages.
 
 **Constraints:**
 
@@ -59,7 +59,7 @@ Success means:
 - English only in v1, in American spelling. Translations come later.
 - Page views are counted with Umami, without cookies; nothing else tracks.
 
-**Terminology:** _chart envelope_ (the versioned chart JSON), _conventions_, _sensitivity window_, _ticks_ (reading menu choices), _voice_ (gentle, straight talk, poetic), _the three paths_ (copy, your own key, free reading), _citation tags_ such as `⟦hd:gate:34.2⟧`, _paste-back_, _keepsake_, _profile_.
+**Terminology:** _chart envelope_ (the versioned chart JSON), _conventions_, _sensitivity window_, _ticks_ (reading menu choices, at most 3), _voice_ (gentle, straight talk, poetic), _the three paths_ (copy, your own key, free reading), _citation tags_ such as `⟦hd:gate:34.2⟧`, _paste-back_, _keepsake_, _profile_.
 
 **Undecided:** which "yu" glyph is the mark (ゆ, 宇 or 結; phase 2); Vimshottari year length and repository layout (phase 1); free-path effort level and output length (phase 4).
```

`README.md` (apply this change):

````diff
diff --git a/README.md b/README.md
index e5c1d68..26c2489 100644
--- a/README.md
+++ b/README.md
@@ -2,7 +2,31 @@
 
 Your birth moment, read through three traditions at once: Jyotish, Human Design and BaZi. The charts are computed in your browser, and your data stays there.
 
-yuhd is being rebuilt in the open. Start with the design: [v1 overview](docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md).
+## What it does
+
+- **Your sky** ([yuhd.com](https://yuhd.com)): enter a birth date, time and place, confirm how the time zone is read, and the three charts are worked out on your device.
+- **Your charts** (`/chart`): the Human Design bodygraph, the Jyotish chart (D1, D9 and D10, South or North Indian) and the four pillars, with how far the birth time could be off before each fact changes, and the conventions each is computed with.
+- **A reading** (`/reading`): choose up to three questions, ask one of your own and pick a voice. yuhd writes the prompt; you take it to ChatGPT, Claude or Gemini, or download it with the charts' images, and paste the reading back. Every citation in it is checked against your chart on your device, and the reading is kept as a book you can print as a keepsake.
+- **Profiles** (`/profiles`): kept in this browser only, exported and imported as `.yuhd` files, or forgotten all at once.
+
+Your charts, profiles and readings stay on your device. The site counts page views, without cookies, and nothing else.
+
+## Working on it
+
+Node 26 and pnpm 10.
+
+```sh
+pnpm install
+pnpm dev                                # the site, with the sky engine built first
+pnpm test                               # unit and browser tests, engine and site
+pnpm lint && pnpm check                 # Biome, Astro and Svelte checks
+pnpm build
+pnpm --filter @yuhd/web e2e             # Playwright on the built site
+pnpm --filter @yuhd/web lighthouse      # the pages' performance and accessibility budgets
+pnpm --filter @yuhd/web eval:readings   # reading evals: calls a paid AI API with the key in .env
+```
+
+The design starts with the [v1 overview](docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md); each phase has its own spec in [`docs/superpowers/specs`](docs/superpowers/specs).
 
 ## License
````

`docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md` (apply this change):

````diff
diff --git a/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md b/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md
index c75d6db..7976983 100644
--- a/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md
+++ b/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md
@@ -38,14 +38,14 @@ yuhd reads a person's birth moment through three traditions at once: **Jyotish**
 | **v1** | Sky engine for the three systems, birth-time sensitivity, stated conventions; birth details with time-zone confirmation; chart pages with plain-language meanings; profiles on the device with export, import and "forget everything"; the reading menu, voice options and child mode; the shared prompt builder; three AI paths (copy, your own key with many providers, free Opus); every sentence linked to the sky, with fact-checking and paste-back; print keepsake; live-sky design |
 | **v1.1** | Astrocartography with three-tradition geography; the reference library (one public page per gate, nakshatra, day master and channel) |
 | **Later** | Gallery of notable people who have passed away, read through the exact public pipeline; Pairs (two charts across three systems); your sigil share card; chart as sound; turning-points calendar export; "Ask the three"; engine on npm plus an MCP server; donations (sliding-scale); translations |
-| **Not doing** | Accounts; storing charts or readings on our servers; readings framed as about another adult (profiles may hold anyone's birth details; phase 3b decides how readings treat them); payments in v1; celebrity pages |
+| **Not doing** | Accounts; storing charts or readings on our servers; readings framed as about another adult (profiles may hold anyone's birth details, and a reading for another adult's profile is written to that person as "you"); payments in v1; celebrity pages |
 
 ## 4. Architecture
 
 ```
 Browser (static site on Cloudflare)
  ├─ Web Worker: sky engine (Swiss Ephemeris WASM + three system layers + sensitivity)
- ├─ IndexedDB: profiles, charts, readings, follow-up threads
+ ├─ IndexedDB: profiles, charts, readings (each with its follow-up thread)
  ├─ Prompt builder ─┬─ Copy path → clipboard / download → any AI chat
  │                  ├─ Own-key path → AI provider directly (browser → provider)
  │                  └─ Free path → yuhd Worker → Anthropic (Opus 5.5)
@@ -126,7 +126,7 @@ The result is shown in plain words, for example: "your HD type holds if your bir
 
 - **Every reading has a core:** who you are, and where the three traditions agree and where they pull apart.
 - **On top of the core, the visitor chooses:**
-  - ticks from the menu below (at most 3 on the free path);
+  - ticks from the menu below (at most 3 on every path: readings that cover many topics turn generic, and the prompt keeps one shape on all paths);
   - one question of their own;
   - a voice: gentle, straight talk or poetic.
 
@@ -147,7 +147,7 @@ The result is shown in plain words, for example: "your HD type holds if your bir
 | Purpose | What does your life seem oriented toward? | HD incarnation cross · Rahu/Ketu axis · favorable element |
 | Where you belong | Where on Earth does your chart come alive? (v1.1) | astrocartography and three-tradition geography |
 
-**Child mode** applies when the person is under about 16, typically a parent reading for their child.
+**Child mode** applies from age alone: a person under 16 on the prompt's date. It is typically a parent reading for their child; the site never asks whose chart it is.
 - The reading speaks to the parent: "understanding your child".
 - Ticks about love and money are replaced by "how they learn", "what they need from you" and "how they rest".
 
@@ -171,7 +171,7 @@ The result is shown in plain words, for example: "your HD type holds if your bir
 1. **Copy the prompt.**
    - **Data note:** nothing leaves the device until you paste it.
    - **Main action:** "Copy prompt", followed by buttons that open ChatGPT, Claude or Gemini in a new tab.
-   - **Also available:** "Copy chart image" and "Download" (the prompt as `.md` plus chart images as `.png`). A single paste with text and image together will be tested in the three major chat apps; it ships only if it works reliably.
+   - **Also available:** "Download", a `.zip` of the prompt as `prompt.md` and the three charts as `.png` (the bodygraph, the Jyotish D1 in the visitor's chosen style, and the four pillars), drawn from the chart page's own figures with their fonts.
    - The text carries the full chart, so images are optional extras for people.
 2. **Your own key.**
    - **Data note:** the browser talks straight to the provider; our server never sees the key or the chart.
@@ -199,7 +199,7 @@ Adding a provider means a pull request. Arbitrary custom endpoints are not allow
 
 ### 4.5 Storage
 
-- **IndexedDB:** profiles, each holding birth data, the chart envelope, readings tagged with the path and model that wrote them, and follow-up threads.
+- **IndexedDB:** profiles, each holding birth data, the chart envelope, and readings tagged with the path and model that wrote them, each reading keeping its own follow-up thread.
 - **`.yuhd` export and import:** a versioned JSON file.
 - **"Forget everything":** wipes all storage and any stored keys.
 - **Guarding against Safari's 7-day storage eviction:**
````

- [ ] **Step 2: Check them**

Read each changed line against spec §1.2 and the code it describes; check the README's commands against `package.json` and `apps/web/package.json` (`dev`, `test`, `lint`, `check`, `build`, and the web package's `e2e`, `lighthouse`, `eval:readings`) and that its two links resolve.

- [ ] **Step 3: Format, check and commit**

```bash
pnpm lint
pnpm --filter @yuhd/web check
git add PRODUCT.md README.md docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md
git commit -m "docs: the overview, PRODUCT.md and the README say what Part 1 of readings ships" -m "The overview and PRODUCT.md take spec 3b's changes (its 1.2): at most three ticks on every path, child mode from age alone, a reading for another adult's profile written to them as you, the Download carrying the chart images in place of Copy chart image, and follow-ups kept in each reading. The README says what the site does now and how to work on it." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 14: The design finish review, the motion review and DESIGN.md (controller task)

Spec §8, step 8: the built page reviewed before it ships. As phase 3a's Tasks 25 and 26 did for `/chart`: captures of the page's states, the `impeccable-finish-reviewer` against the approved comps and the direction contract, the `impeccable-motion-reviewer` on the motion (the comps' decision 6: the band's glide, the stardust and the gathering frontispiece on a page turn; and the checked tags' flight to the band on paste-back), then `DESIGN.md` recorded from what shipped by the `impeccable-documenter`. Not one unit for an implementer: the controller runs the reviews and dispatches each material fix. The code part is the capture spec: four states (the menu with a question chosen, the seeded kept reading with a note open, paste-back with its summary, the keepsake under print) at a desktop's and a phone's width, from the seed profile and Task 12's kept reading, skipped unless `CAPTURE=1`. They were run once while this plan was written: 16 captures, each showing its state.

**Files:**
- Test: `apps/web/e2e/capture.spec.ts`

**Interfaces:**
- Consumes: `seedReading()` (Task 12) and the e2e helpers' `seedReading(page, record)`.
- Produces: Captures under `.impeccable/review/reading/` (git-excluded, never committed); `DESIGN.md` updated.

- [ ] **Step 1: Write the tests**

`apps/web/e2e/capture.spec.ts` (apply this change):

```diff
diff --git a/apps/web/e2e/capture.spec.ts b/apps/web/e2e/capture.spec.ts
index 7e489d7..99d72df 100644
--- a/apps/web/e2e/capture.spec.ts
+++ b/apps/web/e2e/capture.spec.ts
@@ -1,7 +1,8 @@
 import { mkdirSync } from 'node:fs';
 import { fileURLToPath } from 'node:url';
 import { expect, test } from '@playwright/test';
-import { SEED_ID, seedProfile } from './helpers';
+import { seedReading as keptSeed } from '../lighthouse/seed-device';
+import { SEED_ID, seedProfile, seedReading } from './helpers';
 
 const REVIEW = new URL('../../../.impeccable/review/', import.meta.url);
 
@@ -17,3 +18,43 @@ test('finish-review captures of the chart page, settled', async ({ page }, info)
   await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, REVIEW)), fullPage: true });
   await page.screenshot({ path: fileURLToPath(new URL(`${name}-first-viewport.png`, REVIEW)) });
 });
+
+/** The reading page's states for its finish review (spec 3b §3), each at a desktop's and a phone's width. */
+test('finish-review captures of the reading page: menu, a kept reading with a note open, paste-back, keepsake', async ({
+  page,
+}, info) => {
+  test.skip(!process.env['CAPTURE'], 'set CAPTURE=1 to write the finish-review captures');
+  test.skip(!['desktop-chromium', 'phone-chromium'].includes(info.project.name), 'one desktop and one phone');
+  const folder = new URL('reading/', REVIEW);
+  mkdirSync(fileURLToPath(folder), { recursive: true });
+  const name = info.project.name === 'desktop-chromium' ? 'desktop' : 'mobile';
+  const shoot = async (state: string): Promise<void> => {
+    await page.screenshot({ path: fileURLToPath(new URL(`${name}-${state}.png`, folder)), fullPage: true });
+    await page.screenshot({ path: fileURLToPath(new URL(`${name}-${state}-first-viewport.png`, folder)) });
+  };
+  await seedProfile(page);
+  await seedReading(page, keptSeed());
+  await page.goto(`/reading?still#${SEED_ID}`);
+  await expect(page.getByRole('heading', { level: 1, name: 'The Deer Who Builds a House' })).toBeVisible();
+  await page
+    .getByRole('button', { name: /^Human Design: / })
+    .first()
+    .click();
+  await expect(page.getByRole('note')).toBeVisible();
+  await shoot('reading-note');
+  await page.emulateMedia({ media: 'print' });
+  await shoot('keepsake');
+  await page.emulateMedia({ media: 'screen' });
+  await page.getByRole('button', { name: 'A new reading' }).click();
+  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled({ timeout: 60_000 });
+  await page.getByRole('button', { name: /^Your gifts/ }).click();
+  await shoot('menu');
+  await page
+    .getByRole('textbox', { name: 'The reading, pasted' })
+    .fill(
+      '# For you\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧. Not this ⟦hd:type:generator⟧, nor this ⟦??⟧.',
+    );
+  await page.getByRole('button', { name: 'Check it' }).click();
+  await expect(page.getByText(/^3 citations/)).toBeVisible();
+  await shoot('paste-back');
+});
```

- [ ] **Step 2: Run them to see them pass**

Run: `cd apps/web && pnpm build && CAPTURE=1 pnpm exec playwright test e2e/capture.spec.ts -g "reading page" --project desktop-chromium --project phone-chromium`
Expected: 2 passed; `.impeccable/review/reading/` holds `desktop-` and `mobile-` captures of `menu`, `reading-note`, `paste-back` and `keepsake`, each full page and first viewport (16 files). Open each and check it shows its state. (2 runs)

- [ ] **Step 3: Format, check and commit**

```bash
for f in apps/web/e2e/capture.spec.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/e2e/capture.spec.ts
git commit -m "test(web): captures for the reading page's finish review" -m "The Impeccable finish review needs the reading page's states at a desktop's and a phone's width: the menu, a kept reading with a note open, paste-back with its summary, and the keepsake. Written on demand from the seeded profile and its kept reading, and skipped in normal runs." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 4: Dispatch the finish reviewer**

First run the text-binding check from Global Constraints:

Run: `grep -rn '{@html\|innerHTML\|outerHTML\|insertAdjacentHTML' apps/web/src --include='*.svelte' --include='*.ts' --exclude='*.test.ts'`
Expected: no output (as when this plan was written). Anything it prints is a material fix before the review.

Then dispatch the `impeccable-finish-reviewer` agent with this packet:

- The request: "Finish review of the /reading page of yuhd phase 3b, Part 1 (spec `docs/superpowers/specs/2026-12-21-yuhd-readings-3b-design.md` §3; plans 1b, 1c and 1d in `docs/superpowers/plans/`)."
- The confirmed user answers: the nine approved decisions in `docs/design/3b-reading/README.md`, quoted in full, and its "Notes for plan 1b".
- Artifact paths: `apps/web/src/pages/reading.astro`, `apps/web/src/components/reading/*.svelte`, `apps/web/src/components/chart/ChartNav.svelte` and `ProfileSwitcher.svelte` (the new Reading link), `apps/web/src/styles/global.css`.
- Screenshots: the eight full-page captures in `.impeccable/review/reading/` (required), with the eight `-first-viewport.png` captures as named extras.
- The direction contract: `apps/web/.impeccable/surfaces/src-pages-reading-astro.md`.
- `PRODUCT.md`, `DESIGN.md`, and `.claude/skills/impeccable/reference/craft-floor.md`.
- The approved comp: `docs/design/3b-reading/reading.html` (with `reading.css`, `reading.js`, `data.js`). This is a code-led build from an approved HTML comp: say so, and that no image generation is available.
- Hook findings: the Impeccable hook output from this build if it ran; otherwise one line saying no detector ran.
- What changed from the comp on purpose, each with its reason: tables read as lists of rows (plan 1b's ruling 8; Task 6); Download is a quiet button after the chat links, holding while it draws (Task 5); the BaZi image is drawn in SVG (Task 4); a note for a placement no prompt line names is worded from its ID (Task 8); on a phone `/chart`'s profile switcher cuts a long name short (Task 11). And three questions plan 1c left for this review, all drawn as the comp draws them: this chapter's dashed "here" line can pass close to the lit dasha's name; a child not yet in a luck pillar gets a dot before the luck line starts; a Human Design and BaZi knot sits on Jyotish's lane. Ask for a ruling on each, and on `/chart`'s phone navigation at 390 px ("Tok…", and the empty spacer's extra gap).

- [ ] **Step 5: Apply the material fixes**

Read the disposition line. `ship`: go to Step 6. `recapture`: fix the captures (Step 1) and dispatch again. `fix` or `rebuild`: turn `material_fixes` into one fix per component, most material first; each is test first (a browser test that fails on the finding, then passes), then `pnpm lint`, `pnpm --filter @yuhd/web check`, and a commit whose body names the review finding. Then rerun `pnpm --filter @yuhd/web e2e` and `pnpm --filter @yuhd/web lighthouse`, recapture (Step 2) and dispatch the reviewer again with the new captures. After three rounds without `ship`, stop and bring the maintainer the reviewer's last report and what each round changed.

- [ ] **Step 6: Review the motion**

Record two short screencasts against `pnpm exec wrangler dev --port 4420 --ip 127.0.0.1` from `apps/web` (Chrome DevTools MCP `screencast_start`/`screencast_stop`, or Playwright's `recordVideo`) into `.impeccable/review/reading/motion/`: a page turn of the seeded kept reading (the band gliding, the old page to stardust, the new frontispiece gathering), and a paste checked on the menu (its tags flying home to the band). Dispatch the `impeccable-motion-reviewer` agent with them, the direction contract, the comps' decisions 3 and 6 quoted, and the `?still` captures (the reduced-motion path: pages simply change). Apply its material fixes as in Step 5.

- [ ] **Step 7: Record DESIGN.md from what shipped**

Dispatch the `impeccable-documenter` agent: record in `DESIGN.md` the reading page's components and rules as built, after Steps 5 and 6 (the book of pages and its contents, the frontispieces, the marks per tradition and their notes, the braid, the constellation, stardust and the gathering, the sky band and its threads, the menu and its copy row with Download, paste-back and the flight, the keepsake in ink, and the chart images' export: each figure's page style frozen into it, the night ground, its fonts carried), keeping `DESIGN.md`'s existing voice and sections. Where a value it would write differs from the built CSS, it writes the built value. Its sidecar lives in `.impeccable/` and is not committed.

```bash
git add DESIGN.md
git commit -m "docs: DESIGN.md records the reading page as it shipped" -m "The finish review passed; the book, its marks and notes, the braid, the constellation, the motion, the menu's copy row, paste-back, the keepsake and the chart images' export are now part of the design system, as built." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 8: The maintainer's approval**

Bring the maintainer the finish reviewer's last report, the motion reviewer's, what each fix changed, and the `DESIGN.md` diff, with the captures' paths. Part 1 ships only on their approval (the plan's finish).

---

### Task 15: Finish plan 1d, and Part 1 ships

- [ ] **Step 1: Run every gate on the branch**

```bash
pnpm lint
pnpm --filter @yuhd/web check
pnpm --filter @yuhd/web test
pnpm --filter @yuhd/engine test
pnpm --filter @yuhd/web build && cd apps/web && pnpm exec playwright test && pnpm lighthouse && cd ../..
grep -rn '{@html\|innerHTML\|outerHTML\|insertAdjacentHTML' apps/web/src --include='*.svelte' --include='*.ts' --exclude='*.test.ts'
grep -rn "from '@yuhd/engine'" apps/web/src/lib/reading apps/web/src/components/reading | grep -v 'import type'
grep -rn "setAttribute('style'" apps/web/src --include='*.svelte' --include='*.ts' --exclude='*.test.ts'
```

Expected: lint and check clean; every test passes (web 1,847 and the speed test, engine 1,471 with 2 skipped, e2e 213 passed and 45 skipped by project, plus any tests Task 14's fixes added); Lighthouse holds every assertion on the home run and the seeded run; the three greps print nothing. Run Lighthouse on a quiet machine: another busy process lowers `/chart`'s score through its blocking time (see the header's checks).

- [ ] **Step 2: Look at it**

From the built site, at 1,440 px and on a phone (`wrangler dev --port 4420`, Chromium and WebKit): choose a question and Download; unzip the file (Python's `zipfile` reads it, as Finder does) and open `prompt.md` and the three images: the site's fonts in each, the Jyotish chart in the style last chosen on `/chart` with every planet in its sign, the four pillars whole. Follow `/chart`'s Reading link. Record in the ledger what the tests can't see, as a ruling or a fix.

- [ ] **Step 3: Hand off**

Record in the ledger every ruling made and every deferred minor. Part 1 of readings is done when the maintainer approves Task 14's review and this plan's final review, and merges it. On their word to push, watch the site workflow's run: its Lighthouse step runs `/reading` on CI for the first time. If it misses a budget, set that budget from the run's medians with `/chart`'s room (the step's uploaded `.lighthouseci-seeded` reports hold them), in a commit the maintainer approves, as Task 12's ruling says.

Next, as the overview orders it: readings Part 2 (your own key: the two adapters, the provider presets, keys, the OpenRouter sign-in, streaming and follow-ups), then 3c (the plain-language meanings, with its own short spec), phase 4 (the free reading service) and phase 5 (the launch).
