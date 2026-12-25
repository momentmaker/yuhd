# Where You Belong Implementation Plan (v1.1, part 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. The maintainer's standing choice is native execution: one session, one fresh review at the end.

**Status:** built 2026-12-25 on the local branch `where-you-belong`, reviewed, the review's seven findings fixed. Merged and live on yuhd.com the same day at 7584ef6. Spec and sketch approved the same day; the maintainer said to build.

**Goal:** a reading question, "Where you belong", answered by a globe of the visitor's birth sky, its seven strong lines, and the sky from any city.

**Architecture:** The engine gives exact facts (the point each body stood above, the rising sign at each place) through one new worker request. A small web library turns them into a plain `Belonging` object: lines, close cities, the visitor's places, BaZi's direction. The prompt, the citation IDs, the menu's list and the globe all read that one object. The globe, coastlines and place list load only once the question is chosen or a reading that has it is opened.

**Spec:** `docs/superpowers/specs/2026-12-25-yuhd-where-you-belong-design.md`. **Sketch:** `docs/design/where-you-belong/`.

## Global constraints

- A prompt without the question stays byte for byte what it is today.
- Strong lines (BPHS 3.35): Sun and Mars highest; Jupiter and Mercury rising; Moon and Venus lowest; Saturn setting. Close means within 200 km.
- A fact is stated only if it holds for the birth's whole time range. Lines: an exact time, or a range up to 15 minutes either way (drawn as bands). Wider: latitudes only.
- Not on the under-16 menu, not in the navigation, sitemap or footer. No place or choice reaches the analytics.
- The site never says "astrocartography" as its map's name; the page mentions the word once, as what astrologers call it.
- No new dependency. American English. DESIGN.md's rules: hairlines, Arc Light only for what the sky supplies, one Ember, no panels, reduced motion shows the end state.
- Paid evals only at the maintainer's word. No push, merge or deploy without it.

## Review focus

1. A birth or city near ±180° longitude or a pole: distances, bearings and drawing.
2. A time range: no line, sign or tag that changes within it.
3. A `.yuhd` file or a free-path request with forged places: refused, never drawn or prompted.
4. The place list or the engine failing: the menu still works, and the prompt never promises a map it doesn't carry.
5. A kept reading whose profile's birth was edited since: its globe is the reading's own birth, not the new one.

## Interfaces

```ts
// packages/engine/src/earth/earth.ts
export const EARTH_BODIES = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'] as const;
export type EarthBody = (typeof EARTH_BODIES)[number];
export type GeoPoint = { lat: number; lon: number };
export type EarthReport = {
  /** Half the birth's time range as degrees the Earth turned; 0 for an exact time. */
  sweepDeg: number;
  /** At the birth, or the middle of its range; `south` and `north` bound the latitude over the range. */
  overhead: { body: EarthBody; lat: number; lon: number; south: number; north: number }[];
  /** For each place asked, the sidereal rising sign, or null when it changes within the range. */
  rising: (Sign | null)[];
};
// EngineClient gains: earth(input, places, conventions?): Promise<Outcome<EarthReport>>

// apps/web/src/lib/earth/belonging.ts
export type PlaceSlot = 'born' | 'home' | 'one' | 'two' | 'three';
export type PlaceRef = { name: string; label: string; lat: number; lon: number };   // in menu.ts
export type RequestPlaces = { home: PlaceRef | null; wonder: PlaceRef[] };           // in menu.ts
export type Belonging = {
  sure: 'exact' | 'range' | 'day';
  sweepDeg: number;
  lines: StrongLine[];      // ruler first, then the chapter's, then the spec's order; [] when 'day'
  latitudes: { body: EarthBody; south: number; north: number }[];
  places: BelongingPlace[]; // born first
  direction: { element: BaziElement; toward: 'east' | 'south' | 'west' | 'north' | 'center' } | null;
};
export function belongingOf(from: { envelope; timing; report; born; places; cities }): Belonging;
export function belongingIds(b: Belonging): string[];
```

## Tasks

- [x] **1. The engine's Earth report.** `core.equatorial(jdUt, body)` (Swiss Ephemeris' equatorial flag), `earth.ts`, the worker request and client call. Tests: DE440 overhead points from a new reference script (`tools/references/overhead.py`, 243 moments, within 0.01°); a range's bounds; a rising sign that changes in the range is null; bad places refused.
- [x] **2. Lines, places and direction.** `apps/web/src/lib/earth/` (`sphere.ts`, `strong-lines.ts`, `belonging.ts`), `PlaceIndex.largest(n)`. Tests: the verse's table; a body is on the horizon or the meridian along its line; distances across ±180° and at a pole; order by ruler and chapter; directions as first headings; two traditions agreeing; the "one in twelve" measure on the place data; ranges and unknown times.
- [x] **3. The question.** `belong` on the adult menu after Purpose, `places` on the request, `asksAboutPlace`, `requestProblem`, `.yuhd` export and import, the Worker's checks, `READS`. Tests for each, with forged input.
- [x] **4. The prompt and its tags.** The new section and rules, `belongingIds` into `readingIds`, `whatThisIs`, `bodyOfId`, `placeNow`. Tests: old snapshots unchanged; a new snapshot; every tag in the section is in the set.
- [x] **5. The globe.** `apps/web/src/scripts/earth/` from the sketch: camera, light, land, lines, bodies; `apps/web/src/data/land.json` packed by `scripts/land.ts`. Tests: a point goes to the screen and back; land is land and sea is sea from many sides (browser).
- [x] **6. The figure and the sentence.** `BirthEarth.svelte`, `StrongLines.svelte`, `PlaceSentence.svelte`, standing under the sky with `SkyRenderer`. Browser tests: choosing a line, standing and coming back, places typed and cleared, keyboard, reduced motion.
- [x] **7. The reading page.** The menu shows the sentence, globe and list once chosen, and offers them for a typed question; prompts and checks carry the belonging; the book's page opens with the globe; imported readings rebuild it; "Your questions" points to a new reading. Browser and e2e tests, axe, CSP, offline.
- [x] **8. Words and finish.** DESIGN.md, PRODUCT.md, the overview's scope row, README, THIRD_PARTY_NOTICES (Natural Earth); full checks, Lighthouse, a fresh review, fixes. Then ask to merge and push.
