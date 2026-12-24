# yuhd phase 3c: meanings

Approved in conversation with the maintainer, 2026-12-24. Builds on the overview (`2026-12-17-yuhd-v1-overview-design.md` §3, §4.6) and the 3a spec's meaning slots (`2026-12-18-yuhd-site-3a-design.md` §4.5).

## 1. What this is

Every placement a chart shows gets a plain-language meaning: what its tradition says that placement means, in a few warm sentences. A meaning shows on the chart page under its row, and in a reading's note when a sentence cites it. It is general, not a reading: the same text for everyone whose chart has that placement.

Meanings are written once, by Claude in a working session (no API calls, no script that asks a model), and every one is read by the maintainer before it ships. They are files in the repository, shipped with the site; nothing is asked of any AI when a visitor opens a chart, and readings' prompts don't carry them, so no reading costs more.

The chart page's slots already exist (3a §4.5): each fact names its citation IDs, and `meaningFor(id)` fills the slot when a meaning exists. 3c writes the content, adds the fallback from specific IDs to general meanings, and loads meanings after the page.

## 2. What gets written: 537 meanings

One meaning per idea. A specific ID shows the most specific meaning that exists, stepping back to a general one (§3).

### Human Design (151)

| Family (file) | Key | Count |
|---|---|---|
| `hd-types` | `hd:type:<type>` | 5 |
| `hd-authorities` | `hd:authority:<authority>` | 8 |
| `hd-profiles` | `hd:profile:<a>-<b>` | 12 |
| `hd-definitions` | `hd:definition:<definition>` | 5 |
| `hd-centers` | `hd:center:<center>:defined`, `hd:center:<center>:open` | 18 |
| `hd-channels` | `hd:channel:<lo>-<hi>` | 36 |
| `hd-gates` | `hd:gate:<1-64>` | 64 |
| `hd-cross-angles` | `hd:cross:rax`, `hd:cross:lax`, `hd:cross:jx` | 3 |

### Jyotish (267)

| Family (file) | Key | Count |
|---|---|---|
| `jy-ascendants` | `jy:lagna:sign:<sign>` | 12 |
| `jy-grahas-in-signs` | `jy:<graha>:sign:<sign>` | 108 |
| `jy-nakshatras` | `jy:nakshatra:<nakshatra>` | 27 |
| `jy-houses` | `jy:house:<1-12>` | 12 |
| `jy-conditions` | `jy:dignity:<dignity>` (7), `jy:retrograde`, `jy:vargottama` | 9 |
| `jy-mahadashas` | `jy:dasha:<lord>` | 9 |
| `jy-antardashas` | `jy:dasha:<maha>:<antar>` | 81 |
| `jy-pratyantars` | `jy:pratyantar:<lord>` | 9 |

### BaZi (119)

| Family (file) | Key | Count |
|---|---|---|
| `bz-pillars` | `bz:pillar:<stem>-<branch>` (the sixty) | 60 |
| `bz-day-masters` | `bz:day-master:<stem>` | 10 |
| `bz-stems` | `bz:stem:<stem>` | 10 |
| `bz-ten-gods` | `bz:ten-god:<god>` | 10 |
| `bz-strength` | `bz:strength:<strength>` | 3 |
| `bz-elements` | `bz:element:<strongest\|weakest\|missing>:<element>` | 15 |
| `bz-favorable` | `bz:favorable:<element>` | 5 |
| `bz-clashes` | `bz:clash:<pillar>-<pillar>` (the six pairs of year, month, day and hour, as the chart's clash IDs pair them) | 6 |

Every key is spelled from the engine's vocabulary (`packages/engine/src/ids/vocab.ts`), in the order the chart's IDs use. Some keys (`hd:cross:rax`, `jy:nakshatra:mula`, `jy:house:3`, `jy:dignity:exalted`, `jy:retrograde`, `jy:vargottama`, `jy:pratyantar:moon`, `bz:pillar:jia-zi`, `bz:stem:jia`, `bz:ten-god:zheng-yin`) are meaning keys only: no chart fact carries them, and they are reached through §3.

### Left on their "what this is" lines, on purpose

- **D9 and D10 placements** (`jy:<graha>:d9:<sign>`, the vargas' ascendants): a divisional chart is read for one part of life, so a birth-chart meaning would mislead.
- **Transits and contacts** (`jy:transit:…`, `jy:contact:…`): moments in time, not placements.
- **Gate lines** (384): an activation shows its gate's meaning; line meanings can come with the v1.1 reference library.

## 3. Fallback

`meaningFor(id)` tries the exact ID, then its general forms, in this order, and gives the first meaning that exists:

| A chart or reading ID | Steps back to |
|---|---|
| `hd:<side>:<body>:<gate>.<line>`, `hd:gate:<gate>.<line>` | `hd:gate:<gate>` |
| `hd:cross:<angle>:<gates>` | `hd:cross:<angle>` |
| `jy:lagna:nakshatra:<n>[:<pada>]`, `jy:<graha>:nakshatra:<n>[:<pada>]` | `jy:nakshatra:<n>` |
| `jy:<graha>:house:<h>`, `jy:house:<h>:lord:<graha>` | `jy:house:<h>` |
| `jy:<graha>:dignity:<d>` | `jy:dignity:<d>` |
| `jy:<graha>:retrograde` | `jy:retrograde` |
| `jy:<graha>:vargottama` | `jy:vargottama` |
| `jy:dasha:<maha>:<antar>:<pratyantar>` | `jy:pratyantar:<pratyantar>` |
| `bz:pillar:<position>:<s>-<b>`, `bz:luck:<s>-<b>`, `bz:annual:<year>:<s>-<b>` | `bz:pillar:<s>-<b>` |
| `bz:hidden:<position>:<stem>` | `bz:stem:<stem>` |
| `bz:ten-god:<position>:<god>`, `bz:ten-god:<position>:hidden:<god>` | `bz:ten-god:<god>` |

A chart row still shows the first of its IDs that has a meaning (3a §4.5), so a graha's row shows its graha-in-sign meaning, a pillar's row its pillar's, an activation's row its gate's.

## 4. How each meaning is written

- **40 to 70 words**, about the placement, never to the reader: no "you" or "your", so it reads right on a visitor's chart, a child's, and in the notes on a Saints & Sages page. Plain and warm, short sentences, everyday words (PRODUCT.md's voice, in the third person).
- **Attributed:** it says whose view it is ("Human Design says", "Jyotish reads", "BaZi sees"), never states it as fact, and never says a planet physically acts on anyone.
- **Both sides:** the gift and the caution.
- **No predictions,** and none of the topics readings never cover: lifespan or death timing, health or medical claims, pregnancy or fertility, investment advice.
- **Our own words.** Written fresh from each tradition's common understanding. Nothing is adapted from Jovian Archive, the Rave I'Ching, or any copyrighted text. A gate's meaning is drawn from its I Ching hexagram's old public-domain sense, not from Human Design's keynotes; channels are named by their gates.
- **Licensed CC BY-SA 4.0:** a `LICENSE` file beside the meanings, a line in the README, and the footer's open-source line says so.

## 5. Files and loading

- One JSON file per family: `{ "family": "hd-gates", "meanings": { "<key>": "<text>" } }`.
- **Drafts** live in `apps/web/src/content/meanings/drafts/`, which the site never loads. **Approved** families live in `apps/web/src/content/meanings/`. Approving a family moves its file; a draft can't ship by mistake.
- **Loaded after the page:** each approved family is its own chunk, loaded once the page has drawn, so the chart's first load and its Lighthouse budgets don't change. A row's meaning appears when its family arrives; before that, and for a family not yet approved, the slot is empty as it is today (3a §4.5: never a placeholder sentence).

## 6. Tests, written first

- **Keys:** every key in every file, draft or approved, matches its family's pattern, spelled from the engine's vocabulary; no stray keys.
- **Complete:** an approved family has every key §2 lists for it (the 36 channels, the 12 profiles, the 60 pillars, and so on).
- **Rules:** each text has 40 to 70 words (checked with a little give, 35 to 80), contains no "you" or "your", and none of a list of banned words for the topics in §4.
- **Fallback:** each row of §3 resolves an example ID to its general key; an exact meaning wins over a general one.
- **Page:** the chart page shows an approved meaning under its row once loaded, and nothing for a draft.

## 7. Review and shipping

- I write a family as a draft. A script (`pnpm --filter @yuhd/web meanings:review <family>`) builds a review page: each meaning with its plain name ("Mars in Aries", "Gate 34", "甲子 jiǎ zǐ"), its key and its word count. I publish it as a private claude.ai page; the maintainer comments on any entry; I revise and republish.
- When the maintainer approves a family, I move its file out of drafts, and it ships with the next push.
- **Order,** most-seen first: (1) the headline facts: Human Design types, authorities, profiles and definitions; BaZi day masters, strength, elements and favorable elements; Jyotish ascendants and mahadashas (84); (2) centers and channels; (3) gates; (4) grahas in signs; (5) nakshatras; (6) houses and conditions; (7) antardashas and pratyantars; (8) pillars, stems, ten gods and clashes; (9) cross angles.

## 8. Not in 3c

Gate lines, grahas in houses as their own meanings, D9 and D10 meanings, transits and contacts (§2); translations; a public page per meaning (that is the v1.1 reference library, which these grow into).

## 9. Done

All 24 families approved and shipped; the overview's v1 scope line for meanings marked built; PRODUCT.md and the README say meanings are ours and CC BY-SA 4.0.
