# The birth form: the sky answers

Design and plan in one, 2026-12-24. Status: approved by the maintainer on 2026-12-24; built and reviewed the same day; the maintainer approved the push on 2026-12-25, with one line of wording changed ("Which way they run depends on this").
Sketch: `docs/design/birth-form/` ("The sky answers" is the version chosen).

## What a visitor gets

One sentence, and a sky that moves to each answer: the date sends the Moon and planets to their places, the time turns the dome, the city tilts it to that horizon. By the time they press the button they are under their own sky.

> I was born on *Dec 30, 1990* at exactly *10:49 PM* in *Sydney, Australia*.

## Decisions

1. **First step, the sentence alone.** How sure the time is becomes words in it: "at exactly", "at about … give or take an hour" (15 minutes, an hour, 3 hours), "in the morning", "in the afternoon", "in the evening", "at night", "at a time I don't know". These are today's choices, reworded; what they compute does not change.
2. **Second step, beside "Looks right".** Today's time-zone line stays word for word. Under it: "My BaZi luck pillars: *leave them out*" (or *as female*, *as male*), with "Which way they run depends on this", and "Call this sky *a name, if you like*". Leaving them out stays the default, and no direction is ever assumed.
3. **Blanks show their word, then their answer.** *date*, *time* and *city* give way to the visitor's own date and clock format. Their lines fade once the sentence is complete, the full stop appears, and the button turns Ember. Pressed early, it says what is missing, as now, and goes to that blank.
4. **The sky moves once per finished answer.** Not while someone types: it waits for a year from 1800 on and a short pause (iPhone date wheels report every notch), and a new answer carries on from where the sky stands.
5. **It lands exactly where "Looks right" will.** The preview asks the same `resolveBirth` as the chart, so an unknown time or "in the morning" shows the middle of its window, and the clock changes of the day are respected.
6. **On a wide screen the page's own sky moves.** The three readings, the ruler and their threads describe tonight, so they fade while the sky is elsewhere; a line under the hills gives the date, time and place shown. "Back to tonight" is there from the first answer.
7. **On a phone the page opens as today,** headline and full sky first. At the form, a slim sky of its own holds at the top of the screen while the sentence is filled in. It is made only when the form is first used, and only one of the two skies runs at a time.
8. **"Looks right" is still an arrival.** With the sky already there, the 6-second rewind is skipped: the title changes to "The sky when you arrived.", the readings return as the birth's, and the birth mark gathers.
9. **The form never depends on the sky.** The drawn blanks lie over native date, time, select and text fields, and only once the script runs. If the sky throws, it is logged and the sentence goes on. With reduced motion the sky changes without moving.

Unchanged: field IDs, place search, the repeated-hour question, errors, editing from Profiles, keeping and forgetting, what is stored.

## Tasks

Each is test first, and committed when its tests, lint and types pass.

1. **The way there.** `scripts/sky/travel.ts`: the sky at any point between two moments and places. Tests: it starts exactly where the sky stands, ends exactly at the answer, turns the short way, crosses the date line and the equator without a jump, and picks up mid-way.
2. **What the answers say so far.** `scripts/answered-sky.ts`: date, time words and city to a moment and place, or nothing yet. Tests: each kind of time, half-typed years, a city before a date, and agreement with `resolveBirth` for every complete sentence, Samoa's skipped day and a repeated hour included.
3. **The sentence.** Markup, styles and `birth-form.ts` for both steps. Tests: every existing behavior in its 55 tests kept, plus the words of each choice, the second step's answers reaching the chart, keyboard and screen-reader names, and use with no script styles. The end-to-end helper follows the new controls.
4. **The wide sky answers.** `home.ts` hands off to a new `sky-answers.ts`. Tests: tonight's readings and ruler step aside and come back, day and night text stay readable, nothing moves while typing, a failing sky leaves the form working.
5. **The phone's band.** Tests: it appears with the form and not before, never covers a focused field or the place list, and only one sky runs.
6. **The arrival.** Tests: no rewind when already there, the rewind when not (a prefilled or reduced-motion form), the mark gathers.
7. **Finish.** DESIGN.md and the sentence's comps; design and motion review; `/code-review`; every suite, the speed budgets and Firefox; the simulated iPhone; then **the maintainer tries it on a real phone over Wi-Fi before anything is pushed**.

## What could go wrong

- **Text over a moving sky.** A daytime birth turns the sky blue behind the sentence. Contrast is checked at noon, dusk and night at 4.5:1 or better.
- **Slow phones.** The sketch held 60 frames a second at a quarter of a laptop's speed. If a real phone drops frames, the sky steps to the answer with a fade instead.
- **The keyboard on phones.** The band shrinks when the keyboard is up, so the sentence stays in view.
- **A bigger page.** The home page keeps its current speed budgets; nothing new loads before the form is used.
