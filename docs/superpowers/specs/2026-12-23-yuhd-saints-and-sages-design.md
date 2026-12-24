# yuhd: the Saints & Sages pages

- **Status:** draft for review
- **Date:** 2026-12-23
- **Parent:** `docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md` (its "Not doing" line changes, §1.2)
- **Builds on:** phase 3b (`2026-12-21-yuhd-readings-3b-design.md`): the prompt builder (§4), citations and the Markdown reader (§5), the reading book (§3.5), the own-key adapters (§7), the eval checks (§8.1)
- **Sources:** the Saints & Sages series in the maintainer's `thepilgrimage` repository, `saints-and-sages/episodes/<slug>/ledger.md`, which grades every claim as record, reported or legend

## 1. Scope

A page on yuhd.com for each master from the Saints & Sages video series who has a dated birth, carrying one reading of his birth moment that is written about him rather than to a visitor. The pages do two jobs. For yuhd's visitors they are a sample: what a reading looks like before you give your own birth. For the series' viewers they are a companion, linked from each episode's page on walktalkmeditate.com.

The first three are Lahiri Mahasaya, Sri Yukteswar and Paramahansa Yogananda. Laozi and the Buddha, also in the series, have no dated birth (their eras are graded legend and reported, years only), so they get no page.

**Not in scope:** a chart view for a master ("See it on the chart"); a share card per master; translations; the eval's Haiku judge (§5); masters without a dated birth.

### 1.1 Decisions taken with the maintainer (2026-12-23)

1. **Both jobs:** the pages live on yuhd.com, and the series links to them.
2. **Not celebrities:** saints and sages from the series are not the celebrity pages the overview rules out, which stay ruled out (§1.2).
3. **New readings, about him:** the readings the own-key checklist wrote on 2026-12-23 were addressed to "you", told each man his age today (198 for Lahiri) and, in two of six, read the coming year. They are not used. New readings come from a remembered mode of the prompt (§3).
4. **Blind:** the prompt does not name the master, or his birthplace. The model gets the charts computed from his birth, his sex, and the dates of his birth and death; the page says so.
5. **One reading per master, by Claude Opus 5.5**, the model the prompt was tuned on. The maintainer approves each before it goes up.
6. **Approach A:** a prerendered page per master that shows the reading in the reading book, read-only (§6). Chosen over seeding the master into the visitor's own browser (it fills their profiles with a stranger and search engines see nothing) and over a plain article (it doesn't show what a yuhd reading looks like).
7. **Dates as the series grades them:** each page states its birth date's grade and source as the episode's ledger gives them (§2).
8. **Lahiri Mahasaya** is read on 30 September 1828, which the page says is reported, with his own 1826 letter named. His family's "about 9 in the morning" is used as a rough time (§2).
9. **Yogananda** is read on 5 January 1893, the commonly printed date. His page says the series found no source for the day and that the year is disputed.

### 1.2 Changes to PRODUCT.md and the overview spec

The "Not doing" line keeps "celebrity pages" and gains a sentence: "Saints & Sages pages, readings of masters from the series who have died, written about them rather than to a visitor, are not celebrity pages." The same sentence is the one exception to "readings framed as about another adult": a visitor's own reading is still always written to "you".

### 1.3 Changes since approval

Decided while building, each recorded in its plan's ledger:

- **The core asks for "the person these charts describe"**, not "who he was" (§3), and the prompt says the model isn't told who he was and should set aside dates it recognizes (plan 1's final review): the blind decision (§1.1, 4) outranks §3's wording.
- **Each master's data names the other names he went by** (`aliases`) for write:masters' "names him" check, and **his birthplace as his page names it** (`born.place.name`, "Ghurni, now Krishnanagar").
- **Drafts go to one folder per run**, `.evals/saints-and-sages/<date>-<time>/`, so no run overwrites another's (§5).
- **Each master's chart is saved beside his file** (`<slug>.chart.json`, written by `write:masters --charts` and `--keep`), and the pages read it (§6.2): Astro's bundled build can't load the engine's files. The data test rebuilds every chart and fails until they are written again after an engine change.
- **Laozi and the Buddha close the index**, as skies that can't be drawn ("No dated birth, so there is no sky to read"), from `src/data/saints-and-sages-undated.json`: chosen by the maintainer with the comps (docs/design/saints-and-sages/, decision 6), where §1 named only the three.
- **The index names the nodes as the site's band does** ("North Node", "South Node"), where the comps drew Rahu and Ketu.

## 2. The masters

Dates are checked against each episode's ledger. Every exact birth date is graded reported there; none rests on a document the series has seen.

| | Lahiri Mahasaya | Sri Yukteswar | Paramahansa Yogananda |
|---|---|---|---|
| **Slug** | `lahiri-mahasaya` | `sri-yukteswar` | `yogananda` |
| **Born** | 30 September 1828 | 10 May 1855 | 5 January 1893 |
| **Grade** | reported | reported | reported; the day unsourced |
| **Time** | about 9 in the morning: read as 9:00 AM give or take an hour | not recorded | not recorded |
| **Place** | Ghurni, read at Krishnanagar, West Bengal (Ghurni is not in the place list) | Serampore (Shrīrāmpur), West Bengal | Gorakhpur, Uttar Pradesh |
| **Died** | 26 September 1895, Benares | 9 March 1936, Puri | 7 March 1952, Los Angeles |
| **What the page says of the date** | The date and hour come from the family's old account book and *Puran Purush*'s diary horoscope (reported). His own letter of 7 May 1891 gives "May 1826", and a note in his hand says the date isn't exactly known. | The autobiography and Satyananda's biography agree on 10 May 1855; neither cites a document. 10 May 1855 was a Thursday, and Satyananda's "last Friday of Baishakh" fits 11 May. | The day usually printed, 5 January, appears in none of the series' sources, and the year is disputed: the 1920 ship's manifest gives his age as 25, and Neumann has him die at 59. |
| **Episode** | "My Name Should Not Be There" | "An Unheard-of Experiment" | "What Is Behind Your Closed Eyes?" |

All three are read as male: BaZi's luck pillars need the sex at birth (`bazi-sex-input-and-luck-pillar-direction`).

"About 9 in the morning" is read as give or take an hour, 8 to 10 AM, the site's own "rough" time; "give or take three hours" would stretch "about" to six hours. Facts that hold across the window are read; those that don't are marked as depending on the birth time and left uncited, as for any visitor (3b §4).

## 3. The remembered prompt

`buildPrompt` (`apps/web/src/lib/reading/prompt.ts`) takes an optional `remembered: { born: string; died: string; pronoun: 'he' | 'she' }`. Without it, every prompt is unchanged, byte for byte; `PROMPT_VERSION` stays. With it:

- **Who it is for:** "It is about a man who was born on 5 January 1893 and died on 7 March 1952, at 59. Write about him as "he", in the past tense, for readers who want to understand him. Don't guess who he was." There is no "Today is" line.
- **No present-day sky:** the Now, next-year, own-moments and turning-points sections are left out. The facts a reading may cite are the birth chart's alone (`enumerateIds(envelope)`), so a tag for a transit fails the check.
- **Only his lifetime's periods:** luck pillars and dashas that begin after his death are left out of the charts (and out of the facts a reading may cite).
- **The questions,** third person and past tense, each with the adult menu's "Read:" list and word count:
  - **The core.** "Who he was, and where the three traditions agree and where they pull apart." (The rest as the adult core.)
  - **His gifts.** "What came so naturally to him that he didn't count it?"
  - **Calling.** "What work did he grow into, and how did he do it best?"
  - **Purpose.** "What did his life seem oriented toward?"
- **Unchanged:** the voice (gentle), American English, citations, the rules, the birth-time note for a rough or unknown time, the charts.
- **Its own version:** `REMEMBERED_PROMPT_VERSION = 1`, kept with each reading.

## 4. The data

One folder, `apps/web/src/data/saints-and-sages/`, is the single source for the pages, `write:masters` (§5) and the own-key checklist tool, whose masters module moves onto it. Per master:

- **`<slug>.json`:** name; birth (date, time as the site's time mode, the place query and the state its label must name, sex, grade, the date note of §2); death date; the episode (title, YouTube ID, walktalkmeditate.com path `/saints-and-sages/<slug>`); and, once a reading is kept, the reading's model, date written and prompt version.
- **`<slug>.reading.md`:** the approved reading, as the model wrote it.
- **`<slug>.prompt.md`:** the exact prompt that wrote it, shown on the page.

A master with no kept reading gets no page and no index entry.

## 5. Writing and approving the readings

A hand-run script, never in CI: `pnpm --filter @yuhd/web write:masters [--yes] [--only=<slug>] [--keep=<slug>]`.

- It builds each master's chart and remembered prompt and prints the estimate (about $0.25 for all three at Opus 5.5's price). Without `--yes` it calls nothing.
- With `--yes` it writes each reading with Claude Opus 5.5 through yuhd's own Anthropic adapter (`lib/reading/own-key`), the key read from the environment or the repo's git-ignored `.env`, never printed.
- It checks each draft and writes the drafts and a short report to the git-ignored `.evals/saints-and-sages/<date>/`:
  - every mark names a fact in the birth chart;
  - no sentence addresses the reader as "you" outside a quotation;
  - no year after his death appears;
  - the untagged sentences and the forbidden-topic flags (`scripts/eval/checks.ts`).
- The maintainer reads the drafts. A draft not approved is written again with the maintainer's notes, which are not added to the prompt.
- `--keep=<slug>` copies the approved draft and its prompt into the data folder (§4) and fills in the reading's fields; the result is committed. Nothing regenerates a reading during a build.

## 6. The pages

### 6.1 Routes

- `/saints-and-sages/<slug>`, one per master with a kept reading, prerendered.
- `/saints-and-sages`, the index: each master's name, years of life and the reading's own title, linking to his page.
- The site footer links "Saints & Sages" beside "Your profiles". The home page doesn't change.
- All of them are in the sitemap and indexed (unlike `/reading`).

### 6.2 Building a page

The build reads the master's data, builds his chart in Node (as the tools do), and passes the reading, its facts and the chart to the page. No engine worker runs on these pages. The reading's text is in the HTML, its marks shown as their placements' short names; when JavaScript runs, the reading book takes over. The page writes nothing to the visitor's storage.

A master whose birth date or place doesn't resolve fails the build with his name; so does a kept reading with a mark that isn't in his chart (§8).

### 6.3 What the reader sees

- **The top:** his name above the reading's own title, and a line: "Born 5 January 1893 in Gorakhpur · died 7 March 1952 · birth time not recorded". The birth date carries its grade ("reported") and links to the date note on the last page. Lahiri's line gives "about 9 in the morning" in place of "birth time not recorded".
- **The book:** the reading book of 3b §3.5, read-only. Each page opens with its birth-chart figure (the charts, the channels); marks and notes work as in a visitor's reading, without "See it on the chart". The birth sky and its band are drawn as for a visitor's reading.
- **Not shown:** the menu, follow-ups, the keepsake and its download, and the figures that read the present (the chapter, Then and now, the year).
- **The last page, "About this reading",** in place of Then and now:
  - what the model was told: the charts computed from his birth as given here, his sex, and the dates of his birth and death; not his name, and not his birthplace;
  - which model wrote it, when, and with which prompt version; the marks' tally; the prompt itself, folded;
  - the date note of §2;
  - "Watch his episode", linking to walktalkmeditate.com/saints-and-sages/<slug> and its YouTube video;
  - "Read your own birth moment", linking to the home page.

## 7. Design

The pages honor `DESIGN.md` and sit in the reading's world. The new parts get comps at 390 px and 1440 px, approved by the maintainer before they are built: the top of a master's page, "About this reading", and the index. Everything else is the approved reading book. The build ends with the design finish review and the motion review, and `DESIGN.md` and its sidecar are updated from what shipped.

## 8. Verification

- **The prompt:** remembered mode has no "Today is" line and none of the present-day sections, lists no luck pillar or dasha that begins after the death, asks the four parts in the third person and past tense, and gives the years of life. The living prompts match their snapshots in `lib/reading/__prompts__/` byte for byte.
- **The data, in CI:** every master file parses; its dates and grade are well formed; its birth resolves; and every mark in its kept reading names a fact in the chart rebuilt from its birth, so an engine change that renames a fact fails the tests rather than a page.
- **The script:** the "addressed as you" and "year after his death" checks are pure functions with their own tests.
- **The pages:** browser tests for the new parts. End to end: the reading's text is in the HTML with JavaScript off; the book turns with it on; nothing is written to IndexedDB or localStorage; axe on a master page and the index; the footer link; the sitemap lists the pages.
- **Budgets:** one master page joins Lighthouse CI, its budgets set from local medians as /reading's were.

## 9. Build order

1. **Plan 1:** the remembered prompt (§3), the data (§4), `write:masters` (§5), and the comps (§7).
2. **The maintainer's gates:** the three readings approved and kept; the comps approved.
3. **Plan 2:** the pages (§6), the footer link, Lighthouse, PRODUCT.md and the overview spec (§1.2), README, the finish and motion reviews, `DESIGN.md`. It goes live when the maintainer says push.

A master added later needs a data file and an approved reading, and no code.

## 10. Open questions

None at the time of writing.
