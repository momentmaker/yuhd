# Reading page mockups (phase 3b, plan 1a Task 1)

Status: **approved by the maintainer on 2026-12-22**, with the nine decisions below as drawn, after one change the maintainer asked for at review: a mark per tradition in place of one plain point for every citation (decision 3). Plan 1b builds the `/reading` page from these mockups.

## How to open

Open `reading.html` in a browser; it reads `data.js` next to it. These query strings show each state:

| State | Query |
|---|---|
| A kept reading, its first page | none |
| Any page of it (six: five sections, then "Then and now") | `?page=2` … `?page=6` |
| A mark opened: its facts under the sentence (this one carries two, Saturn's sign and its vargottama), its thread up to the sky | `?open` |
| A tag that is not in the chart, opened (a real mistake the check caught) | `?flag` |
| A new reading, for a profile that already has one | `?state=new` |
| A first visit: no reading yet, so the menu leads | `?state=first` |
| A rough birth time's note | `?state=first&time=window` |
| Child mode (a parent reading for a child of 9) | `?state=child` |
| Paste-back, checked: the summary, the reading, Keep it | `?state=pasted` |
| The printed keepsake | `?print`, or print the page |
| Reduced motion, settled (no dissolve, no flight) | `?still`, or the system setting |

Turn pages with the arrows at the foot, the arrow keys, or a swipe on a phone. Touch any mark. In the menu, choose up to three and watch the sky band light what they will read; "Copy prompt" copies the real prompt. Resize the window under 860 px for the phone layout.

`data.js` is generated from the chart fixtures through the real code in `apps/web/src/lib`: the facts and their "what this is" lines, the menu, the prompt, and three readings parsed and checked by the Markdown reader and the citation check:

- **By default, a real reading:** Claude Opus 5.5's answer to the real prompt for the Tokyo test chart in eval run 2 (2026-12-22), "The Deer Who Builds a House": about 1,300 words, 77 tags, all in the chart.
- **With `?flag`, a real mistake:** Claude Sonnet 5.5's reading from eval run 1, which named the ascendant's nakshatra Uttara Ashadha instead of Uttara Phalguni; the check flags it.
- **On paste-back, a short sample** written for these comps, with one tag not in the chart and one that is not a citation, so the summary shows both.

The chart is the synthetic Tokyo test, no real person.

## Direction

**Pages of a book.** Chosen by the maintainer on 2026-12-21 from a re-rolled hand ("more elegant and declutter with a calm vibe"), then asked to be "even more awesome". The contract lives in the Impeccable surface brief for `apps/web/src/pages/reading.astro`.

A reading is a small book made of light: one page at a time, each opened by a figure drawn from the chart, each claim ending in a point of light that threads to the real sky. Calm at rest; one signature move per moment.

## Decisions (approved)

1. **A reading is a book of pages.** One page per section of the reading, then a last page, "Then and now". The contents column lists the pages (the current one lit, read ones marked), "A new reading", and the profile's earlier readings, newest first.
2. **A frontispiece opens each page**, drawn from the chart: the three traditions' marks (who you are), the defined channels (gifts), the maha dashas and luck pillars with "you are here" (this chapter), the next twelve months as an arc of dated turns (the year ahead), the question itself (your question), and the sky at birth beside the sky on the reading's day (then and now).
3. **Citations are points of light in their tradition's mark**, not visible codes. Each mark is drawn from its tradition's own chart: a triangle for Human Design (a bodygraph center), a diamond for Jyotish (the North Indian chart), an upright pillar for BaZi (a pillar); the sky's own facts, like a Saturn return, keep a round point. Marks are drawn in SVG, never font characters, so they are the same on every device. A run of tags is one claim's evidence: found tags of one tradition side by side share one mark, so the real reading's 77 tags read as 56 marks (no claim in it mixes traditions). Each mark is a button named for its tradition and facts. Touching one opens its facts under the sentence (a tinted wash, never a box: the mark and tradition, then each fact's label and value and detail, a "what this is" line said once for facts of one kind, "See it on the chart") and draws a thread from the mark to each of its bodies on the sky band. Tags naming one row of the chart (the Moon's sign, house and dignity) show that row once. A tag not in the chart keeps a mark of its own, hollow in rust, marked "not in your chart"; a tag yuhd can't read is a hollow ring, marked so.
4. **The braid in the gutter.** Three strands, Human Design, Jyotish and BaZi, each headed by its mark, run beside the page and knot at each paragraph whose tags draw on more than one tradition. It is computed from the tags, never drawn for effect. The first page's figures carry the same marks beside their names: the reading's key.
5. **The constellation grows as you read.** The bodies the reading cites, where they stood at birth, joined in the order the reading first cites them; each page adds its stars; it completes on the last page and becomes the keepsake's cover.
6. **The sky turns with the page.** The sky band glides along the Sun's path to the bodies the page cites; the old page dissolves into stardust and the new one gathers into its frontispiece. Under reduced motion, pages simply change.
7. **The menu is a page of the same book.** The core line; up to three of the thirteen questions (two columns on a desktop), with the band lighting what they will read and a short list of those placements, each led by its tradition's mark; one question of your own; the voice; then "Take it to a chat" (the data note, Copy prompt as the one Ember, ChatGPT, Claude and Gemini, Download) and "Bring the reading back" (checked here, nothing sent). After a paste, Keep it becomes the Ember and Copy prompt turns quiet.
8. **The keepsake prints in ink on white**: a cover with the constellation, the title and the birth, then every page, each mark a small mark and a numbered note, and "What it rests on" listing every note, led by its mark and tradition, with its facts (tags not in the chart in rust), with a colophon of how the reading was made.
9. **On a phone** the contents wrap into a row at the top, the braid becomes a narrow strand at the page's left edge (its strands without head marks, too close to fit them), the frontispieces keep their labels and marks at size, a mark's note opens under its sentence across the page's width as on a desktop, and the constellation follows the page.

## Notes for plan 1b

- Port the behavior and numbers, never the DOM building: the comp builds nodes in script; the build draws the Markdown reader's tree in Svelte.
- The marks: 14px boxes with the shape centered; triangle `M0 -4.5 L4.7 3.3 H-4.7Z`, diamond with a 4.5 half-diagonal, pillar 4 by 9.2 with a 1.4 radius, round point radius 3, unreadable-tag ring radius 3.6; a 7px halo at 0.07 (0.18 lit). The button aligns by `vertical-align: middle`, which puts the mark at the lowercase letters' middle in Chromium and WebKit alike; aligning by baseline dropped it to the baseline in WebKit.
- Gathering a run (tags with only spaces between) belongs in the Markdown reader's output or a pure helper beside it, tested: same tradition and found merge; a tag not in the chart or unreadable stands alone; one fact row shows once.
- The comp's bodygraph and rasi figures are schematic. The build reuses 3a's `bodygraph-geometry.ts`, `rasi-geometry.ts` and the BaZi figure, scaled down.
- The thread drops into the gap under its line, runs out past the measure, and climbs beside the page; the build should part it around words with 3a's Sky Parts, as the chart page's threads do.
- The sky band shows about 300° of the Sun's path across the screen and centers the page's bodies; bodies whose labels would collide take turns above and below the line.
- The page-turn dust is a canvas that exists only during a turn (about 1.5 s), so a resting page costs nothing.
- Not in these comps: the own-key path (Part 2), which joins "Take it to a chat" as a second path.
