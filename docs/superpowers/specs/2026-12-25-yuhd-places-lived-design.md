# yuhd v1.1: places you've lived

**Status:** approved by the maintainer, 2026-12-25, with the question "Which felt most like home?". Built on the local branch `places-lived`, 2026-12-25; not merged yet. Part 2 of "Where you belong" (`2026-12-25-yuhd-where-you-belong-design.md` §13). Design and build plan in one page, since it adds to what is live.

## 1. What this is

Part 1 looks ahead: where might your chart come alive? Part 2 looks back. You add the cities you've lived in, with the years, and see whether a strong line ran close and which chapter of your life you were in. You are the one person who can say whether it fits.

**Success looks like this:** someone sees one plain sentence about a city they know well, and can tell for themselves whether it rings true.

## 2. Why the years matter

Measured on 6,000 random births, each life cut into random stays from birth to now, in random cities from the 1,500 largest, all within 2,500 km of one another as most lives are:

| Cities lived in | One is close to **some** strong line, by chance | One is close to the line of **a chapter you were in there**, by chance |
|---|---|---|
| 1 | 8% | 3% |
| 3 | 21% | 5% |
| 5 | 28% | 6% |
| 6 | 32% | 7% |

(The draft said about one in twenty for five cities. It took one moment of each stay; a stay of years can cover two chapters, which makes it about one in sixteen.)

"A line ran near a place you lived" is true of nearly a third of lives, so on its own it says little. "You lived near Mercury's line during your Mercury chapter" is much rarer. The page leads with the second, shows the first quietly, and gives both numbers for as many places as were named. A test measures them again, so they can't go stale.

## 3. What the visitor sees

1. **One quiet line** under the place sentence: "Add places you've lived". Nothing opens unless it's pressed.
2. **Rows in the sentence's own style:** "I lived in ___ from ___ to ___." Up to six, whole years, in any order; overlaps are fine.
3. **One question before anything is shown:** "Which felt most like home?" One tap, or skip it. It comes first so the answer isn't shaped by the lines. It isn't a blind test, because the globe has already drawn them, and the page doesn't call it one.
4. **On the globe:** a thin thread sewn in ink joins the cities in the order they were lived in, from the birthplace to where they live now. Not Arc Light, which marks only what the sky supplies, and stitched, because the first pictures showed that an unbroken thread reads as one more line of the sky. The words under the globe say what it is.
5. **In the list**, one line for each: "Chicago, 2004 to 2012, in your Rahu chapter. No strong line is close." When both meet: "Dhaka, 2015 to 2019, in your Jupiter chapter, and Jupiter's line runs 10 km away."
6. **In the reading**, the "Where you belong" page gains a short passage that looks back, and asks rather than tells: does that fit what you remember?

A new reading starts with the places from the last one, so nobody types them twice.

## 4. Rules

- **Never say what happened there.** The reading can't know. It says what the tradition links to the line and the chapter, then leaves the rest to the visitor.
- **Never explain a hard time by a line,** or call a place a mistake.
- **No match is said plainly,** and so is a place that felt like home with no line near it. The answer to "which felt most like home?" goes in the prompt whether or not it fits.
- Rahu and Ketu have no line, so in those chapters there can be no double match, and the page says why.
- A birth time known within 15 minutes counts a line only where it holds for the whole band, and a chapter only where it holds for the whole range. With anything wider there are no lines, so this isn't offered.
- BaZi and Human Design add nothing here. BaZi's luck pillars run in ten-year spans too, but tying them to cities would be our invention.

## 5. Privacy

Where someone lived, and when, says more about who they are than a birth chart does. It is never asked for by default, stays on the device with the reading, and goes only where the prompt goes. The note beside it says so. On the free path the Worker passes it on and keeps none of it.

## 6. How it is built

1. **The facts.** `lived` on a request's places (city, years, and which felt most like home), and on `Belonging`: the lines close to each, and the chapters its years fell in, from the dashas the chart already holds. The engine doesn't change. Tests: years across two chapters, a time range, the chance table.
2. **The prompt and its checks.** Tags `sky:near:lived1:mercury` to `lived6`; the chapter uses the dasha tags that exist. The new rules, `.yuhd` files, and the Worker's checks with forged input. A prompt with no places lived stays byte for byte what it is now.
3. **The page.** The rows, the one question, the thread and the list; the kept reading; places carried over from the last one. Browser and end-to-end tests on three devices, accessibility, offline.
4. **Words and finish.** DESIGN.md, PRODUCT.md, full checks, one fresh review, fixes. Then pictures for the maintainer, and the question of merging.

No new dependency, and no separate sketch: the globe and the sentence exist, so the pictures at the end are of the real thing.

## 7. To decide

1. **Ask "Which felt most like home?"** (§3.3). Recommended: yes. It gives the reading something true to compare with, including when it doesn't match. The cost is one more tap.
2. **Up to six places.** More makes a chance match likelier and the prompt longer.
