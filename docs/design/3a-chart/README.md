# Chart page mockups (phase 3a, Task 25)

Status: **approved by the maintainer on 2026-12-18**, with the eight decisions below as drawn. Part 2 of the 3a plan builds the `/chart` page from these mockups.

## How to open

Open `chart.html` in a browser; it reads `data.js` next to it. These query strings show each state:

| State | Query |
|---|---|
| The Sun selected and lit in the sky, the three readings and all three charts (default) | none |
| Another body, for example the Moon (any of the 13) | `?body=moon` |
| Unknown birth time: noon sky, "depends on your birth time" facts | `?time=window` |
| Jyotish North Indian chart, D9 | `?style=north&varga=d9` (also `d10`) |
| Conventions panel open | `?conventions=open` |
| The engine failed to start, with Try again | `?failed` |
| Reduced motion, settled | `?still` (or the system setting) |

Resize the window under 860 px for the phone layout. You can also touch a body in the sky, in the body row, in the bodygraph columns or in the Jyotish chart to select it.

## Direction

**One body, three readings.** The maintainer chose this on 2026-12-18 from three layouts. The contract lives in the Impeccable surface brief for `apps/web/src/pages/chart.astro`.

- The page opens under the real sky over the birthplace at the birth moment. It faces south, as the home page does.
- The selected body is ringed and glows. If it is below the hills or out of view, it is marked on the horizon.
- Under the hills, three readings of the selected body (Human Design, Jyotish, BaZi) are threaded up to it. The body row follows the readings; on a 1440×900 screen it starts just below the first screen, as in the approved comp.
- Below come the now strip, then the three charts, each with its facts list, then the conventions panel.

## Decisions (approved)

1. **The Sun is selected by default.** It is the one body all three traditions read; its solar term sets the BaZi month pillar.
2. **Two lights for Human Design.** Personality, at birth, is warm arc light (#ffe2b4). Design, about three months before, is a cooler starlight (#cdd8ff). The cool starlight is a new token for DESIGN.md.
3. **Phone crop.** The sky takes about three quarters of the screen height, centered on the selected body when it is above the horizon. Part 2 adds the home page's drag to look around.
4. **Unknown birth time.** The sky is drawn at noon in honest daylight, showing only the Sun and the Moon, with a plain note. Facts that change during the day show each possibility with its share. The North Indian chart, the ascendant, the houses and the hour pillar say they need an exact time.
5. **Newcomer first.** Each facts list leads with the headline facts. Folded under "show" are the centers and channels, the 26 activations, the clashes, and the luck pillars one by one.
6. **When scrolled past the sky,** a thin sky band (the Sun's path with every body on it) stays at the top. Lit placements in the charts thread up to it.
7. **Motion.** Stars twinkle, the selected ring breathes, and pulses travel up the threads. Each chart fades in from a blur here; Part 2 replaces that with stardust gathering, from the same stardust as the home page's birth mark.
8. **Engine failure.** The sky keeps its stars but draws no bodies. The page says plainly what happened, says the birth details are kept, and offers one ember "Try again".

## Notes for Part 2

- `data.js` was generated from the 3a chart fixtures (`apps/web/src/lib/chart/fixtures`) through the chart view models (facts, now, conventions, links) and the home page's sky model. The chart is synthetic: Tokyo, December 30, 1990, 10:49 PM; no real person.
- The mockup writes the fixture's strings with `innerHTML`. The Svelte components must bind text instead.
- Threads drawn over the page do not yet part around sky labels, as DESIGN.md's Sky Parts rule asks. The sky's own arc, meridian and stars do part.
- The bodygraph's gate positions are approximate, derived from the directions between centers. Part 2 draws them at their conventional positions.
- The finish review against these mockups and DESIGN.md happens at the end of Part 2.
- On 2026-12-20 the maintainer chose the comp's tall desktop sky over fitting the body row into the first screen; the sky lowers its altitude scale only where its path would run along the hero's words.

## Built

The maintainer approved the built page on 2026-12-21, at commit 8f543a1 on the phase-3a-part-2 branch, and asked for no changes at approval. During the finish review the maintainer asked for three changes: tick marks along the Sun's path, with the selected body's mansion, gate and solar term lit, as on the home page; body labels moved off a shallow path so the path no longer runs hidden under the Moon's label; and, on 2026-12-20, the comp's tall desktop sky in place of fitting the body row into the first screen.
