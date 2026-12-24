# Saints & Sages mockups (plan 1 Task 5)

Status: **approved by the maintainer on 2026-12-23**, with the twelve decisions below as drawn. Plan 2 builds the Saints & Sages pages from these mockups.

## How to open

Serve `docs/design/` (for example `python3 -m http.server 4420` in it). Every page reads `data.js` here and the approved book's stylesheet from `../3b-reading/`, so the pages sit in that world by construction. Add `&still` (or `?still`) to any of them to freeze motion.

| Page | Address |
|---|---|
| The index, `/saints-and-sages`: the skies arrive oldest first | `saints-and-sages/index.html` |
| The index with one reading's constellation drawn (as on hover or focus) | `saints-and-sages/index.html?lit=yogananda` |
| A master's page, its first page: his name, the reading's title, his dates and their grade | `saints-and-sages/master.html?m=yogananda` (or `m=lahiri-mahasaya`, `m=sri-yukteswar`) |
| Any page of his reading | `saints-and-sages/master.html?m=sri-yukteswar&page=2` … `&page=4` |
| The last page, About this reading | `saints-and-sages/master.html?m=lahiri-mahasaya&page=5` |
| The grade's link: to the date note on the last page | `saints-and-sages/master.html?m=yogananda&note` |
| A mark opened, its note under the sentence (no "See it on the chart") | `saints-and-sages/master.html?m=yogananda&open` |

Resize under 860 px for the phone layout. Turn a master's pages with the arrows, the arrow keys or a swipe; touch any mark.

`data.js` is generated from each master's data file, kept reading and kept prompt (`apps/web/src/data/saints-and-sages/`) through the site's own engine, view models, Markdown reader and citation check: the readings are the real ones the maintainer approved on 2026-12-23, and every sky is computed from the birth in the data. The book's figures (the three charts, the channels) are the approved mockup's drawings fed each master's chart, standing in for the components the site already draws them with.

## Direction

**Each under his own birth sky**, chosen by the maintainer on 2026-12-23 from a dealt hand of three layouts (a catalog in two columns, a shelf of spines, each under his own birth sky). The contract lives in the Impeccable surface brief for `apps/web/src/pages/saints-and-sages/index.astro`.

Each master is shown by the one thing his reading was made from: the sky he was born under. A master's page opens straight into his reading, as a visitor's own reading opens.

## Decisions (approved)

1. **The index is three real birth skies, oldest first**, each the Sun's path with every body of his birth sky on it, the Sun lit and named. Under each: his name, his years and the reading's tally ("69 marks, all in his chart") at the left; the reading's own title and its first sentence, in italic, at the right. The whole entry opens his reading. (The maintainer chose all seven ideas below, 2026-12-23.)
2. **One zodiac for all three**: every sky on the same longitudes, Aries at the left, a short tick at each sign's start and the signs named once along the top of the stack (three letters on a phone).
3. **An honest Moon**: where the birth time is unknown, the Moon is drawn as a short thick arc of everywhere it could have been that day, labeled "the Moon, somewhere that day"; Lahiri Mahasaya's "about 9 in the morning" gives an arc of about a degree.
4. **His reading's constellation**: hovering or focusing an entry draws the bodies his reading leans on, grown by how often it cites them and named, joined by arcs woven over and under the path in the order the reading first cites them. On a touch screen, the entry nearest the middle of the screen lights.
5. **Their lives on a ruler of years** (1820 to 1960) beside the title: three hairline spans that overlap, the lit entry's span brighter.
6. **Also in the series**: Laozi and the Buddha close the index, each under a dotted line where a sky would be: "6th century BCE, by the old telling. No dated birth, so there is no sky to read." with a quiet link to his episode. They close the page rather than open it, so the drawn skies keep the first view. (A change from spec §1, which named only the three; plan 2 carries it.)
7. **The skies arrive**: on load each path draws across and its bodies gather to their places, one sky after another, oldest first; settled at once under reduced motion.
8. **A master's page is the approved reading book, read-only.** Its first page: his name above the reading's title; "Born January 5, 1893, in Gorakhpur" with the grade, *reported*, as a small link to the date note on the last page; "Died March 7, 1952 · birth time not recorded"; then "A reading of his birth moment, written by Claude Opus 5.5 from his charts, without his name. About this reading". Lahiri's line gives "about 9 in the morning, in Ghurni, now Krishnanagar".
9. **The book's figures**: the core opens with the three charts as the key, gifts with his channels, calling and purpose with the three charts; a BaZi pillar the birth time leaves open is an empty dotted frame. The contents open with "Saints & Sages" (back to the index) in place of "A new reading"; no earlier readings, no menu, no keepsake. A mark's note has no "See it on the chart".
10. **About this reading**, in place of Then and now: its figure is the sky he was born under with every body the reading leans on lit; then what the model was told, the tally, "Where his dates come from" with the grade and the ledger's note (and Lahiri's place note), the prompt folded under "The prompt it was given", his episode ("watch it on Saints & Sages or on YouTube") and "Read your own birth moment".
11. **No Ember on these pages.** The page turn leads a master's page, as it does a visitor's reading; "Read your own birth moment" is a quiet link, so the pages never read as an ad for yuhd.
12. **The footer** carries "Saints & Sages" beside "Your profiles", on every page of the site.
