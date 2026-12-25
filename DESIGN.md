---
name: yuhd
description: One sky, three readings. The real sky over you, read by Jyotish, Human Design and BaZi.
colors:
  night-zenith: "#03050b"
  night-deep: "#070b17"
  ground: "#050507"
  starlight-ink: "#f1ead9"
  starlight-ink-2: "rgb(241 234 217 / 0.78)"
  starlight-ink-3: "rgb(241 234 217 / 0.58)"
  hairline: "rgb(241 234 217 / 0.3)"
  arc-light: "#ffe2b4"
  arc-light-soft: "rgb(255 226 180 / 0.72)"
  cool-starlight: "#cdd8ff"
  cool-starlight-soft: "rgb(205 216 255 / 0.7)"
  ember: "#f2a65a"
  ember-hover: "#f5b06a"
  ember-ink: "#20140a"
  error: "#ffc9a0"
typography:
  display:
    fontFamily: "Ysabeau Variable, Optima, Candara, sans-serif"
    fontSize: "clamp(50px, 6.3vw, 92px)"
    fontWeight: 300
    lineHeight: 0.98
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Ysabeau Variable, Optima, Candara, sans-serif"
    fontSize: "clamp(40px, 5vw, 72px)"
    fontWeight: 300
    lineHeight: 1
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Ysabeau Variable, Optima, Candara, sans-serif"
    fontSize: "clamp(36px, 3.8vw, 54px)"
    fontWeight: 320
    lineHeight: 1.02
    letterSpacing: "-0.01em"
  sentence:
    fontFamily: "Ysabeau Variable, Optima, Candara, sans-serif"
    fontSize: "24px"
    fontWeight: 330
    lineHeight: 1.85
  reading:
    fontFamily: "Ysabeau Variable, Optima, Candara, sans-serif"
    fontSize: "clamp(18px, 1.4vw, 21px)"
    fontWeight: 380
    lineHeight: 1.38
  body:
    fontFamily: "Ysabeau Variable, Optima, Candara, sans-serif"
    fontSize: "19px"
    fontWeight: 380
    lineHeight: 1.5
    fontFeature: "lnum, tnum"
  sky-name:
    fontFamily: "Ysabeau Variable, Optima, Candara, sans-serif"
    fontSize: "20px"
    fontWeight: 400
  label-caps:
    fontFamily: "Ysabeau SC Variable, Ysabeau Variable, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    letterSpacing: "0.16em"
  meta-caps:
    fontFamily: "Ysabeau SC Variable, Ysabeau Variable, sans-serif"
    fontSize: "13px"
    fontWeight: 520
    letterSpacing: "0.12em"
  note:
    fontFamily: "Ysabeau Variable, Optima, Candara, sans-serif"
    fontSize: "16px"
    fontWeight: 380
  problem:
    fontFamily: "Ysabeau Variable, Optima, Candara, sans-serif"
    fontSize: "17px"
    fontWeight: 380
    lineHeight: 1.5
  page-title:
    fontFamily: "Ysabeau Variable, Optima, Candara, sans-serif"
    fontSize: "clamp(40px, 4.2vw, 58px)"
    fontWeight: 300
    lineHeight: 1.04
    letterSpacing: "-0.012em"
  page-heading:
    fontFamily: "Ysabeau Variable, Optima, Candara, sans-serif"
    fontSize: "clamp(30px, 3vw, 42px)"
    fontWeight: 300
    lineHeight: 1.04
    letterSpacing: "-0.012em"
  entry-name:
    fontFamily: "Ysabeau Variable, Optima, Candara, sans-serif"
    fontSize: "clamp(30px, 2.6vw, 38px)"
    fontWeight: 300
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  undated-name:
    fontFamily: "Ysabeau Variable, Optima, Candara, sans-serif"
    fontSize: "26px"
    fontWeight: 300
  ruler-year:
    fontFamily: "Ysabeau Variable, Optima, Candara, sans-serif"
    fontSize: "12px"
    fontWeight: 380
    fontFeature: "lnum, tnum"
  han:
    fontFamily: "Noto Serif SC Variable, Songti SC, Hiragino Mincho ProN, serif"
    fontSize: "clamp(40px, 4.6vw, 64px)"
    fontWeight: 500
    lineHeight: 1.08
rounded:
  pillar: "4px"
  check: "3px"
  pill: "999px"
spacing:
  gutter: "clamp(20px, 4.4vw, 64px)"
  section: "clamp(80px, 12vw, 168px)"
  way: "clamp(72px, 9vw, 128px)"
  column-gap: "clamp(28px, 3.8vw, 56px)"
  horizon: "620px"
components:
  button-ember:
    backgroundColor: "{colors.ember}"
    textColor: "{colors.ember-ink}"
    rounded: "{rounded.pill}"
    padding: "11px 26px 13px"
  button-ember-hover:
    backgroundColor: "{colors.ember-hover}"
  link-quiet:
    textColor: "{colors.starlight-ink-2}"
  sentence-input:
    textColor: "{colors.starlight-ink}"
    typography: "{typography.sentence}"
    padding: "0 4px 1px"
  sky-tag:
    textColor: "{colors.starlight-ink}"
    typography: "{typography.sky-name}"
  reading:
    textColor: "{colors.starlight-ink-2}"
    typography: "{typography.reading}"
    padding: "16px 0 0"
  event:
    textColor: "{colors.starlight-ink}"
    padding: "12px 0 0"
  pillar:
    textColor: "{colors.starlight-ink}"
    rounded: "{rounded.pillar}"
    padding: "18px 6px 16px"
  pillar-master:
    backgroundColor: "rgb(255 226 180 / 0.05)"
  index-entry-name:
    textColor: "{colors.starlight-ink}"
    typography: "{typography.entry-name}"
  undated-name:
    textColor: "{colors.starlight-ink}"
    typography: "{typography.undated-name}"
  lives-ruler-year:
    typography: "{typography.ruler-year}"
---

# Design System: yuhd

## Overview

**Creative North Star: "The Dark-Sky Site"**

yuhd is a field at night, far from town. The page is the real sky over the visitor at this moment, computed in the browser: deep blue-black from the zenith down to a horizon glow tinted by the season, the Milky Way and bright stars at their true positions and in their true colors, planets steady, the Moon textured and at its true phase with earthshine on its dark side. Four painted ridges close the sky, stepping from hazy blue to near black, with a treeline, a few roofs and a far town's lit windows, all under a fine grain. In daylight the sky is honestly blue and the stars are gone until the visitor lifts the daylight away. Everything below the hills is ground: the place where three traditions read what is above.

Light is information, never decoration. The one warm arc across the sky is the Sun's path, named in two lines ("the Sun's path" over its three scales) and carrying three tick scales (27 nakshatras, 64 gates, 24 solar terms); where a body sits, its mansion, gate and term light as thin measured spans on those scales. Hovering a reading shows how that tradition draws the same sky: junction stars, the Han lunar mansions, or gate numbers. The meridian comes down through the hills as the needle of a ruler of moments, and hairline threads run from each reading to the needle's base, so every sentence visibly points to the sky, and the time, it came from. Each answer in the birth sentence takes the sky to that moment and place; confirmed, it gathers stardust into the visitor's mark, and a kept sky returns as dashed rings on today's arc. The page rejects the category default: a gold zodiac wheel on a decorative starfield promising a cosmic blueprint.

The chart page (`/chart`) opens under the sky at the visitor's birth, drawn from the engine's positions in the same language: the selected body (the Sun at first) is ringed and breathing, and three short readings of it, one per tradition, are threaded up to it from under the hills. Below, the three charts are drawn as light, each beside its facts list, and selecting any body lights it in the sky, in all three charts and in their facts at once.

The reading page (`/reading`) is a small book made of light. A reading pasted back from a chat app is laid out one page at a time, each section a page, each opened by a figure drawn from the chart, and a last page, "Then and now". Every claim ends in a point of light in its tradition's mark that opens the fact it rests on and threads up to the body on a thin band of sky across the top. A braid of the three traditions runs in the gutter, and the reading's constellation grows beside the contents as the pages are read. Making a reading is a page of the same book, and the keepsake prints in ink on white.

The Saints & Sages pages (`/saints-and-sages`) show each master by the sky he was born under. The index stacks three real birth skies, oldest first, on one zodiac, each honest about what isn't known (a Moon drawn as the arc it crossed that day where the hour is lost); an entry hovered or focused draws its reading's constellation over its sky. A master's page is the reading book, read-only, with his name and dates on its first page and "About this reading" last. The pages carry no Ember: nothing there is sold, so every way on is a quiet link.

Motion is the sky's own: the sky fades in, the meridian grows, the arc traces, planets ignite along it, figures appear, the mist drifts and the arc breathes. Time can be moved by hand, along the ruler. On `/reading` a turned page comes in at once while the old one's lines dissolve into stardust, its figure gathers, and the band glides to its bodies; a checked paste's tags fly home to the band. On the Saints & Sages index the skies arrive one after another, oldest first, each path drawing across as its bodies gather. With reduced motion (or `?still`) the sky renders once, settled, and pages simply change.

**Key Characteristics:**

- One dark field, drenched; no cards, no panels, no light mode. Day is a sky state, not a theme.
- Warm arc-light is the color of measurement; ember is the color of action; nothing else is saturated.
- One humanist face (Ysabeau) set light, its small caps tracked for labels; Han characters in a Song/Mincho serif.
- Hairlines (1px) for every rule, ring, thread, span and underline.
- Inputs are underlined words inside a sentence.
- The sky parts around text instead of text sitting on a panel.

## Colors

A night palette of blue-blacks and starlight cream, warmed by one arc of light and one ember.

### Primary

- **Ember** (#f2a65a): the action color, and only the action: the "Read my sky" pill, the mobile jump link, the dot in the mark. Hover lifts to **Ember Hover** (#f5b06a). Text on it is **Ember Ink** (#20140a).

### Secondary

- **Arc Light** (#ffe2b4): the Sun's path, its ticks and spans, the thread dots and lit thread state (0.85 alpha), lore rings and Han mansion names, kept-sky rings (0.55 alpha, dashed 2/2.5), the ruler's needle and moments and the meridian's line down to it (0.45 alpha), focus outlines, the caret, wheel markers and lit wheel labels, the master pillar border (0.6 alpha), the arc's name.
- **Arc Light Soft** (0.72 alpha): citation codes, the arc's scale line, event dates, the ruler's readout, its moment dates and its "today" or "born" label, lore captions, "your Venus" ghost names, and the for-you line, each a value the sky supplies.
- **Cool Starlight** (#cdd8ff): Human Design's design side only, the body's place about three months before birth: in the bodygraph its lit half-channels, the selected body's design gate dot (and, on phones, its number) and the selected row's design value; in the facts list a lit design fact. **Cool Starlight Soft** (0.7 alpha) for the "design" column title and the "design, about three months before" caption; the other design values sit at 0.62.

### Neutral

- **Night Zenith** (#03050b): the top of the sky, the stage background, the theme color and the night halo.
- **Night Deep** (#070b17): the mid sky. The canvas sky runs zenith, deep, rgb(18 22 40), then a horizon of rgb(40 36 50) mixed 16% toward the season tint. In daylight each stop blends toward rgb(22 58 110), rgb(34 80 138), rgb(60 108 164), rgb(108 140 180).
- **Ground** (#050507): below the hills; the page background and the nearest ridge.
- **Starlight Ink** (#f1ead9): headlines, input values, sky names, event text, the brand.
- **Starlight Ink 2** (0.78 alpha): body prose, readings, nav, controls.
- **Starlight Ink 3** (0.58 alpha): labels, meta, small-caps lines, notes, footer.
- **Hairline** (0.3 alpha): rules, wheel rings, pillar borders, link underlines. Not a text color.
- **Error** (#ffc9a0): form error text; on `/reading` also what the citation check caught: the hollow mark of a tag not in the chart or one yuhd can't read, its italic flag, those counts in the paste-back summary, a fact the chart now reads differently, and the motes of a stray tag (rgba(255 201 160)). The own-key path's problems take it too: a key field's rule when its key is refused, and each problem's line, at Problem size (17px/1.5, roman), in the words of `apps/web/src/lib/reading/own-key/problems.ts`.

### Painted materials (canvas only)

Ridges, far to near: top rgb(50 58 86) to rgb(34 39 60); rgb(30 34 51) to rgb(21 23 35); rgb(16 17 26) to rgb(11 12 18); rgb(7 7 10) to rgb(5 5 7). Trees and roofs take their ridge's top value. Town windows rgb(255 207 143 / 0.92); the town glow is the season tint, eight anchors around the year (spring green, summer amber, autumn rust, winter blue). Moon disc #fbf6e8 to #c7bea9 with soft grey maria; its night side rgb(10 14 28 / 0.86).

The globe of "Where you belong" (Birth Earth) is painted from the same night: its ocean runs rgb(6 9 20) in the dark to rgb(27 66 118) under the Sun, its land rgb(21 24 37) to rgb(92 108 134), the painted ridges' blues, under a haze of rgb(122 156 198) at the lit rim; city lights are rgb(255 207 143). The Arc Light on it is the sky's own: the Sun's path, the seven lines, the threads.

### The sky as an image

`/sky.svg` (`apps/web/worker/sky-image.ts`) is the home page's sky over Kyoto at the moment it is asked for, 1200 by 520, for the repository's README. It takes its colors, hills, stars and bodies from the same code as the canvas and keeps the same rules: honest daylight, One Sky Tag names, no Ember. Names keep off one another and off the Sun's path. Its letters are Ysabeau italic outlines, because an image can't load a font. The social cards (`pnpm --filter @yuhd/web cards`) set "One sky, three readings." on the ground under that same sky, with the mark. Each Saints & Sages page has its own, taken from the index: the master's birth sky with his reading's constellation lit, over his name, the reading's title and his years; the index's card stacks all of them.

### Paper inks (the keepsake only)

The printed keepsake is ink on white (#fff): text #1b1b1f, cover lines and section heads #4a4740, notes #2e2c28, the colophon and unchecked marks #5d5a52, rules and the cover's orbit #d8d4cb. Its one warm ink, #8a6a3a, carries the marks, their note numbers and the constellation's lines; a tag not in the chart prints in rust (#9a4a1c). None of these appears on screen. These seven are the keepsake's own values, set in its print style and nowhere else; they are not tokens of the screen system.

### Named Rules

**The One Ember Rule.** Ember appears only on the primary action and the brand dot. If a second thing on screen is ember, one of them is wrong. The Ember follows the likeliest action: on the menu's foot Copy prompt holds it until the free path is opened or a pasted key has listed its models, then that path's button (Send me a code, Write my reading, Write it again; or the own key's Write my reading) takes it and Copy prompt turns quiet; a checked paste's Keep it takes it from both; a stopped reading's Keep it, or after a problem its Write it again, holds it at the writing book's foot; on "Your questions" it is Ask. The Saints & Sages pages have no primary action and so no Ember at all; only the brand's dot keeps it.

**The Light Is Measurement Rule.** Arc Light marks things the sky actually supplies (the ecliptic, a lit gate, mansion or term, a thread to the meridian, a citation, a date in the sky, a body of a kept chart). It never decorates a heading or a border for emphasis alone.

**The Honest Daylight Rule.** When the Sun is up the sky is blue and the stars are hidden; the visitor may lift the daylight, but the page never shows a night sky at noon by default.

**The Two Lights Rule.** Human Design reads two moments, so it takes two lights: personality (at birth) in Arc Light, design (about three months before) in Cool Starlight. Cool Starlight marks nothing else on any page.

## Typography

**Body and Display Font:** Ysabeau Variable (fallback Optima, Candara, sans-serif), a Garamond-boned humanist sans, set light (300 to 330) at display sizes and 380 for text, with lining tabular numerals throughout.
**Label Font:** Ysabeau SC Variable, set lowercase so the small-cap forms show, tracked 0.1em to 0.3em.
**Han Font:** Noto Serif SC Variable (fallback Songti SC, Hiragino Mincho ProN), weight 500, for stems, branches and lunar mansions.

### Hierarchy

- **Display** (300, clamp 50 to 92px, 0.98, -0.02em, balanced): the one hero headline.
- **Headline** (300, clamp 40 to 72px, 1.0): "Three ways to read one sky"; "How yuhd reads" (clamp 36 to 56px) and "Coming up in the sky" (clamp 32 to 48px) run a step down. The rewind clock uses the same weight at clamp 34 to 64px.
- **Title** (320, clamp 36 to 54px, 1.02): each tradition's name, with a meta-caps line beneath it.
- **Sentence** (330, 24px, 1.85): the birth sentence; 21px under 1100px, clamp 23 to 27px (1.72) under 860px.
- **Lead / Now** (italic, 18 to 21px): hero prose, "Now read yours." (34px italic 380), each tradition's "Right now..." line (21px), the for-you line (20px).
- **Reading** (380, 18 to 21px, 1.38, pretty wrap): the three readings under the hills. Event text is 21px Starlight Ink.
- **Body** (380, 19px, 1.5; 18px under 860px; measure 56 to 58ch).
- **Sky Name** (italic 400, 20px for planet tags; 17px for the arc's name and the Sun mark; 15px for stars and meteors; 14px for lore and ghost names): every name placed on the sky.
- **Label Caps** (600, 15px, 0.16em): tradition names over readings, with the subtitle at 460 in Ink 3.
- **Meta Caps** (520, 13 to 16px, 0.1 to 0.3em): sky-tag sublines, the arc's scale line, compass points, event dates, the ruler's readout and day labels (11px), wheel centers, pillar column names.
- **Wheel Labels** (12.5px, Ink 3): segment names and gate numbers. Under 860px only the lit label shows, at 22px.
- **Note** (italic 380, 16px, Ink 2 or Ink 3, measure 56 to 58ch): data notes, the own key's warnings and start lines, status lines.
- **Problem** (380, 17px, 1.5, roman, measure 58ch): what went wrong, in Error; the same size in Ink 2 or Ink 3 for a line that waits rather than fails ("Write your question first.", Ask's waiting lines), and for Remember on this device and the chat links.
- **Page Title / Page Heading** (300, clamp 40 to 58px, 1.04, -0.012em, balanced; Page Heading clamp 30 to 42px for each later page's heading): a reading's title and "A new reading" on `/reading`; "Saints & Sages" on its index and a master's reading title. The reading's own text runs at Reading size (clamp 18 to 21px) on a looser 1.58 line in Starlight Ink at 0.88, its subheads 300 at clamp 22 to 28px.

- **Entry Name** (300, clamp 30 to 38px, 1.1, -0.01em): a master's name under his sky on the Saints & Sages index. **Undated Name** (300, 26px): Laozi and the Buddha under "Also in the series".
- **Ruler Year** (380, 12px, lining tabular numerals): the year labels of the lives ruler; its lives are named at 13px roman.

**The Italic Is Voice Rule.** Italic carries what speaks to the visitor now: the lead, the invitation, the sentence values, the control labels, the "Right now" lines, the for-you line, names in the sky. Roman carries explanation.

**The One Sky Tag Rule.** Anything named on the sky is an italic name, optionally over a lowercase meta-caps line; no other label shape is placed on the canvas.

## Layout

Full-bleed. Horizontal padding is the gutter (clamp 20 to 64px) at every width. The horizon is set from the viewport (64% of its height, clamped 520 to 760px, so the three readings' headings sit above the fold on a 1440×900 desktop; 70%, 540 to 640px under 860px) and the stage is the horizon plus 58px; the sky fills it, the hills overlap it, compass points sit just under it, and the three readings sit in a three-column grid on the ground below (gap clamp 28 to 56px). The hero headline sits top left (max 620px) with the prose under it and, by day, "Daylight hides the stars. Lift it". The ruler of moments opens the ground, full width between the gutters, before the three readings. The sentence form floats top right (400px; 340px under 1100px).

"Coming up in the sky" follows the hero (top padding clamp 72 to 120px) as an auto-fill grid of events (300px minimum, gap 22px by clamp 28 to 56px). Tradition sections are two equal columns (gap clamp 32 to 96px) alternating figure side, separated by clamp 72 to 128px; sections open with clamp 80 to 168px of night. Principles run in three columns.

The reading page is a book, centered: a 220px contents column, then the page (up to 660px, its text at a 62ch measure) after a 92px gap that holds the braid, with padding 64px over 96px; from 1400px a third 220px column holds the constellation, and below that it sits under the page (max 280px). The header sits 86px down, under the fixed 64px band, and the page sets `scroll-padding-top: 88px`, so whatever is scrolled into view stops below the band. Under 860px the book becomes one column (padding 28px, 72px at the foot, 34px at the left for the braid's strand), the contents a wrapped row at the top, and the constellation (max 240px) follows the page.

The Saints & Sages index is centered at up to 1440px (padding 28px over 40px between the gutters; header 40px down, with no band). Its intro is a 5:7 grid (gap clamp 28 to 56px), the title and lede (46ch) at the left and the lives ruler at the right, bottom-aligned; under it the signs' row (22px), then the entries, each a full-width sky (72px tall; 64px under 860px) over the same 5:7 grid of name and dates at the left, the reading's title and opening line at the right. "Also in the series" follows 56px down. Under 860px every 5:7 grid becomes one column (gap 14px). A master's page takes the reading book's layout unchanged.

Breakpoints: 1100px narrows the form; 860px stacks everything into one column, hides nav except Source, moves the form below the readings and gives it a slim sky of its own, centers the ruler's needle and drops the threads, moves the daylight words right after the ruler, shows the ember jump link in the hero and shows only lit wheel labels. Coarse pointers get the "Drag the sky to look around" hint.

## Elevation & Depth

Depth comes from the sky, not from surfaces. No surface sits above the ground color. Layering is atmospheric: canvas sky, drifting mist (two faint lavender radials), the painted hills canvas with its grain, an SVG grain at 0.4 soft-light, then labels and text, with threads over all.

**Shadow Vocabulary**

- **Night halo** (`0 0 28px var(--night-0), 0 0 64px var(--night-0)` on the headline; 18/40px on lead prose; 24/50px on the form; 16px on the sigil caption; 10px on lore; six layers from 2 to 24px on the two small notes, the daylight words and the privacy line, by night and by day, since thin italics need the dark right at their edge): text over the sky carries a halo of the sky's own darkness.
- **Day halo** (`0 0 14px rgb(10 28 58 / 0.9), 0 0 30px rgb(10 28 58 / 0.7)`): the same halo in the daytime sky's blue, on labels, lead, form and caption once daylight passes 0.45.
- **Ember glow** (`0 8px 24px -10px rgb(242 166 90 / 0.6)`, hover `0 12px 30px -10px` at 0.75): under the ember pill.
- **Lit pillar glow** (`0 0 28px -8px rgb(255 226 180 / 0.45)`): the BaZi month pillar while the Sun is selected.
- **Lit point glow** (`0 0 10px rgb(255 226 180 / 0.7)` on the current page's dot in the reading's contents; 0.6 on a chosen question's dot in the menu; `drop-shadow(0 0 3px rgb(255 226 180 / 0.75))` on a citation mark hovered or open): a point of light glowing, never a surface lifting. With the ember and pillar glows, the only shadows.

**The Darkness Halo Rule.** Text that sits on the live sky gets a halo of the sky's current color, never a box, scrim or panel behind it.

**The Sky Parts Rule.** The arc, its ticks and spans, and the meridian feather away behind text: softly (half strength, 12px blur) behind lines of prose and control rows, fully behind sky labels and the sigil caption. The birth mark draws on its own layer and parts fully around every text line, control and label. On the chart page every parting is full, around each word over the sky, and the threads part the same way around those words and the chart's words below the sky (Birth Sky, Chart Threads). On the reading page a mark's threads part the same way around the page's words and the band's names (Mark Threads). Lines never run through a word.

## Shapes

Lines, not containers. Readings, events, "Right now" lines and the footer are opened by a 1px top hairline; wheels are concentric 1px rings with radial ticks; threads are 1px curves ending in small arc-light dots; spans are 1.4 to 2px strokes along the arc's scales, parting around bodies. Dashes mean "not this sky": kept-chart rings (2/2.5), the BaZi mansion links (2/4), and on the Saints & Sages index the dotted line (2/7, Ink at 0.22) where an undated master's sky would be. The mark is ゆ drawn with the sky's lines (`docs/design/logo-yu`): a stem on the east, the Sun's day as a loop rising from it, the meridian through the loop, and the Sun in Ember at noon where the two cross, every stroke one round-capped weight; at favicon size it drops ゆ's tail and foot sweep. On the home page it writes itself as ゆ is written, in about 1.6s: the stem into the loop and out to the tail (0.82s), the meridian down to its foot (0.38s), then the Sun lights (0.32s). Other pages, reduced motion and `?still` show it whole. The birth sigil keeps the earlier mark's geometry, an orbit tilted -18° around an upright axis. The only closed shapes are the four BaZi pillars (1px hairline, 4px radius) and the ember pill (fully round). Inputs have no box at all: a 1px bottom rule, radius 0. Two small closed forms belong to the own-key path: Remember on this device's 16px check box (1px Ink 3 outline, 3px radius, Arc Light once ticked, holding an 8px Arc Light square at 1px radius), and Stop's 10px square (1px outline in its text color, 2px radius, filled on hover). The 1px and 2px radii are these two marks' own values, not a step of a radius scale. On `/reading` the citation marks are the only other closed forms, each drawn from its tradition's chart (a bodygraph center's triangle, the North Indian chart's diamond, a pillar, the sky's round point); a fact note opens as a tinted wash fading from the left, never a box.

## Components

### Ember Pill (primary action)

Warm, round, the only filled thing on the page. Ember with Ember Ink text, 24px weight 520, padding 11px 26px 13px, fully round, a 20px SVG arrow (1.8 stroke) after the label. Hover lifts 1px, turns Ember Hover and deepens the glow; active presses 1px down; disabled drops to 0.55 opacity with a progress cursor. Motion 0.25s on the house ease. Under 860px the same treatment at 18px (padding 8px 18px 9px) is the jump link to the form.

### Quiet Link

Inherited color, 1px underline in Hairline at 0.22em offset; hover turns the underline Arc Light. "Back to tonight", "Back to now" (or "Back to your arrival") and "Forget it" are buttons styled the same way in Ink 2, and "Your profiles" is a quiet link.

### Sentence Form

The birth moment is written as one sentence, "I was born on *date* at exactly *time* in *city*.", at Sentence size in Ink 2 (clamp 23 to 27px on a 1.72 line under 860px). How sure the time is becomes words in it: "at exactly", "at about … give or take an hour", "in the morning", "in the afternoon", "in the evening", "at night", "at a time I don't know".

- **A blank** waits with its word (italic Ink 3 over a 1px Ink 3 rule), then shows its answer in the visitor's own date and clock format (italic 420, Starlight Ink) at the answer's own width. **A choice** shows its words over a dotted rule with a small drawn chevron. The native date, time, select and text fields lie over them unseen, so a tap opens the device's own wheel or list (where a choice of part of the day gives its hours); a field typed into shows itself, with an Arc Light caret. Hover strengthens a rule to Ink 2; focus turns it Arc Light with a faint arc wash (0.06). Without the script the native fields stand as they are.
- **The sentence whole:** its rules let go over 0.6s, the full stop appears, and the pill, outlined in Hairline until then, turns Ember. Pressed early it says what is missing, in Error, and goes to that blank.
- **The confirm step** takes the pill's place: the birthplace in full, the time zone the time was read in (21px italic), then two lines at 19px that are asked for nowhere else, "My BaZi luck pillars: *leave them out*" (or "as female", "as male"; "Which way they run depends on this.") and "Call this sky *a name, if you like*", then "Looks right" and a quiet "Change".
- Below: the kept row ("Kept on this device." with "Your profiles" and "Forget it", 16px Ink 3), a privacy line in italic Ink 2, and the error line in Error.

### The Sky Answers

Each settled answer takes the sky there: the date sends the bodies to their places, the time turns the dome, the city tilts it to that horizon. It moves once per answer, never while someone types, and stands exactly where "Looks right" will find it.

- **The way** takes 2s on an ease in and out, from wherever the sky stands. The dome turns the short way however many years go by. **Nothing flashes:** a body whose step the eye can't follow fades out (whole up to 10° a frame, gone by 40°) and gathers again as the sky slows, and over more than ten days the daylight eases from one end's to the other's instead of running through every day between. Crossing the equator the view turns to face the other pole, so the sky goes dark for a moment at the middle.
- **On a wide screen the page's own sky moves.** The prose, the ruler, the readings and their threads tell of tonight, so they go in 0.15s and come back over 0.5s, and one line stands under the hills in the visitor's own date and clock format, "sun, dec 30, 1990, 10:49 pm · sydney" (meta caps 15px, Arc Light Soft; "about 12:00 pm" for a time that isn't known). The daylight words move up under the title. "Back to tonight" is there from the first answer and takes the sky home the same way.
- **On a phone the form has a slim sky of its own** (196px, edge to edge, the whole dome over its hills, its line at the foot in meta caps 13px), held at the top of the screen while the sentence is filled in. It never covers the blank being filled or the list of places; with the keyboard up, or the phone on its side, only its foot stays (84px). One sky draws at a time.
- **Bodies dim behind words** (to 0.12 of their light; 0.5 behind the title's large letters), whole again 40px clear of them, so the Sun never washes out the sentence; it keeps a quarter of its glow, so it never goes out of a daytime sky. No name but their own is set over the Sun's or the Moon's disc, and none within 48px of the form. By day Ink 2 and Ink 3 over the sky rise to 1 and 0.94, and the small lines take a closer day halo (3, 9 and 18px; the two small notes keep their own six layers, in the day's blue).
- **Confirming** where the sky already stands only changes the words: the title becomes "The sky when you arrived.", the readings return as the birth's, and the mark gathers; on a phone the page rises to it. Confirmed from tonight's sky on a wide screen, the years run back to the birth first, over 7.7s, under the rewind clock.
- A sky that can't be drawn is logged, and the sentence goes on without it.

### Ruler of Moments

Time moves along a hairline ruler that slides under a fixed needle. On wide screens the needle is the meridian, carried down from the horizon through the hills as a 1px Arc Light line at 0.45 that breaks around the ruler's words; on phones it stands at the ruler's middle. Top to bottom:

- **A row:** "Move through time" (italic 15px, Ink 2) at the left; at the right the readout (meta caps 13px, Arc Light Soft: "now", "+3 h 20 min", "−2 days 4 h") with the quiet "Back to now" beside it once time has moved. The button's place is kept while it is hidden, so nothing shifts.
- **The moment under the needle:** a meta-caps date ("tomorrow, 21:32", Arc Light Soft) over a 17px Starlight Ink sentence, centered on the needle and kept inside the gutters. Its row's height is always reserved.
- **The tape** (56px, fading out over 36px at each gutter): a 1px baseline in Ink at 0.35; day bands above it (6px, rgb(150 180 230 / 0.22)) for the hours the Sun is up at the place; a 9px tick at each local midnight with its day label under it (meta caps 11px, "today" in Arc Light Soft, otherwise "fri 19" in Ink 3) and a 4px tick every six hours; moments as 2.8px Arc Light dots on 14px stems; the needle as a 1px Arc Light line with a 3px dot above the moments.

**Around a birth** the ruler's zero is the birth, at the birthplace: the sky shows the birth plus the offset there, the moments and day bands are the birth's 30 days either way, the birth's own day is labelled "born" (Arc Light Soft) and moment dates are plain ("dec 31, 04:12") in the birthplace's time. The readout says "born" at the birth itself, and the button reads "Back to your arrival". Away from the birth the title says how far ("The sky 3 hours after you arrived.", in one rounded unit), the prose gives the shown moment on the birth's own clock, the readings are that moment's, worded as the live sky's, and the mark clears until the ruler comes back. The title keeps the height of its longest wording so the prose under it never moves. On phones the readout keeps the label's line and the way back takes the line under it. "Back to tonight" leaves the birth for now at home, and pressing an event in "Coming up in the sky" does the same before moving there.

A day is 170px wide (118px under 860px) and the ruler reaches 30 days either way. Drag it sideways (vertical swipes still scroll); time stays where it is left, and letting go within 28px of a moment eases onto it over 500ms. As a slider it takes arrows (an hour; a day with Shift), PageUp and PageDown (the next and the previous moment), Home and Escape (now), with a 1.5px Arc Light focus ring. The lift control appears only by day: under the prose on wide screens, after the ruler on phones.

### Sky Tags

HTML labels over the canvas, never clickable. A planet tag is an italic 20px name ("Jupiter, rising") over a meta-caps line ("magha · gate 29.3") in Ink 3, right-aligned when it sits left of its body. The arc's name is italic 17px Arc Light over its scale line in meta caps Arc Light Soft. It is never dropped: it goes near the apex in the upper half of the arc, clear of the two lines under each tag; failing that, anywhere in the upper half clear of the tags themselves; failing that, at any point of the arc. No tag sits on the hills: every sky label stays above the far ridge, about 56px over the horizon; only the Sun's own horizon mark sits lower. The Sun below the hills is marked the same way at the horizon (on phones, just above the ridges, without its subline). Stars and meteors are italic 15px; compass points meta caps at 0.3em. By day sublines lift to Ink 2.

### Lore Overlay

Hovering a reading fades in that tradition's drawing of the sky: 7px Arc Light rings on the nakshatra junction stars with italic 14px Arc Light Soft names; the Han lunar mansions in 19px Han type in Arc Light, joined by dashed lines; or the gate numbers. Ordinary star names step back while lore shows; marks that cannot be placed without overprinting, or that would sit below the horizon minus 6px, are dropped, ring and all.

### Readings

Three columns under the hills. Each: 1px Hairline top rule (Arc Light at 0.7 on hover or focus), 16px top padding, Label Caps tradition name with its subtitle, the reading in Reading type at Ink 2, then a row with the citation code (`⟦hd:gate:11.4⟧`, Ysabeau 15px, Arc Light Soft) and a quiet "What is...?" link. Hover also lights the thread, the body's spans and the lore overlay.

### Threads

An SVG layer over the hero. One 1px curve from each reading's top-left corner up to the needle's base, just under the ruler's day labels, so no thread crosses a word; Arc Light at 0.34 (0.85 when its reading is hovered), a 3.2px foot dot with a 9px faint ring, and a 2px pulse that travels along each thread.

### Birth Sigil

Once the sky stands at a confirmed birth, stardust (560 points; 320 under 700px wide) gathers over 2600ms into the visitor's mark: the orbit, its axis, and the seven birth bodies placed on the orbit by longitude and joined in zodiac order. An italic 15px Ink 2 caption sits under it, centered, max 300px, placed before the sky tags so they find room around it. Settled stardust fades fully wherever it lies under text or a control. Moving the ruler away from the birth clears the mark; coming back gathers it again.

### Kept Sky

The active profile is stored only in the browser. Its bodies return on today's arc as dashed Arc Light rings with italic "your Moon" names in Arc Light Soft, and the for-you line under "Coming up in the sky" names close passes or explains the rings.

### Event List

"Coming up in the sky": up to six events within the ruler's 30 days, each opened by a 1px Hairline, a meta-caps date in Arc Light Soft ("tomorrow, 19:44") over a 21px Starlight Ink sentence. Each is a button, plain until hover or focus underlines its sentence in Arc Light; pressing it eases the ruler and the sky there over 700ms, scrolling back up to the ruler first if it is out of view.

### Wheels

Nakshatra and gate wheels as 540-unit SVGs: hairline rings, ticks at 0.4 ink, segment labels 12.5px in Ink 3, two meta-caps center lines (15px; 21px on phones). The current segment lights with a 0.16 Arc Light fill and Arc Light label; bodies are 5 to 6px Arc Light dots (Earth as a ring) with italic 13px names (22px on phones).

### Pillars

Four columns in the traditional order, hour to year. Each a hairline box (4px radius, padding 18px 6px 16px) holding a meta-caps column name, stem and branch in Han type, and a 15px English gloss in Ink 2. The day pillar (day master) takes a 0.6 Arc Light border and a 0.05 wash.

### Birth Sky

The home page's sky at the birth moment, as SVG: the night gradient (or, with the Sun above −6°, the daytime blue with only the Sun and the Moon), stars by magnitude and color with those brighter than magnitude 2.2 twinkling, the Moon at its true phase, the Sun's path as a 1.2px Arc Light line at 0.55 (0.7 by day), a 0.2 meridian at the azimuth the page faces, four painted ridges and a far town. On a desktop it is the comp's tall sky, 78% of the screen's height (600 to 720px), so on a 1440×900 screen the body row starts just below the first screen. On a phone it is 76% (560 to 660px), turns toward the selected body when it stands more than 4° up, and drags sideways up to 150° either way, with the home page's drag hint. The selected body takes a 1.4px Arc Light ring (22px around the Moon on a desktop, 18px on a phone; 9px otherwise) over a breathing glow. A failed engine leaves the stars, draws no bodies and shortens the sky to 0.72 of its height.

**The scales.** The arc carries the home page's three tick scales: 27 nakshatras outward (4 to 13px) from the chart's own ayanamsa rather than Lahiri, 64 gates across it (2.5px each side, 0.8px at 0.48) and 24 solar terms inward (4 to 11px), the outer and inner ticks 1px at 0.6, wherever the path stands at least 1° up. Where the home page lights the bodies' spans faintly until one is focused, here only the selected body lights spans, at 0.95: its mansion (1.4px) and its gate (2px, on the path), and for the Sun its solar term (1.4px); Earth lights none. Spans part 10px around each drawn body (26px around the Moon). By day the ticks go and only the spans stay. The arc carries no two-line name on `/chart`.

**The guard.** A desktop draws altitude at the same scale as azimuth (the view spans 268° across) unless the tall arc would run hidden under one line of the hero's words (the name, birth line, conventions line and notes at the top left) for more than 48px within the line's width. Then the guard lowers the altitude scale, never the sky's height, half a percent at a time down to a quarter, until no line hides more than 48px of arc and the band the bodies can reach (5.3° over the arc, plus the Moon's radius) ends 24px under every line. A lowered sky keeps that band on the lowered scale and draws what lies above it on a second scale up to the zenith, 16px from the top, so its upper sky keeps its stars; a body drawn there, as Pluto can be, goes unnamed where its name would reach the words. The guard reads only the path, never a body, so the sky does not move when the bodies arrive or another is selected. Phones and the failed sky keep their scale.

**Parting.** The arc, its ticks and spans, and the meridian part around every word over the sky: the hero's words, the nav's, the sky tags and the drag hint. Each line of text is measured on its own, and its hole is a hard core at the words' own box under a 12px feather, so a line never shows through even a short word. A tick, or a stretch of span, whose point on the path falls in a hole is dropped, never left standing alone in the gap. The mansion's and the term's spans, which run off the path, also keep out of the band level with each line of the hero's words (within 12px of its height), from the left edge to 240px past the line's end, where they would read as a leader line drawn from the words; the gate's span, on the path, parts as the arc does. A star whose disc a word's hole would clip is dropped rather than cut to a sliver.

**Tags.** No other name sits on the hills: a star or body whose tag would reach below the label floor (60px over the horizon, above the far ridge) drops its subline, then its tag. Only the brightest stars are named (under magnitude 0.6; at most five, two on a phone), and never among the hero's words. A body's tag is a pointer target that selects it, and turns Arc Light over an Arc Light Soft subline while the body is selected. Where the arc would run under one of its lines for more than 40px, the tag moves just over the arc (6px clear), or under it where that would meet another tag or the words, by no more than its own height and never onto the hills, so no tag hides more than 40px of arc wherever either side is free. A body counts as in view only when it stands at least 0.5° up with its whole ring inside the view: only then are its dot and tag drawn and its ring placed there, so no body is drawn at the edge and marked out of view at once. Otherwise the selected body is marked on the horizon (a 9px ring around a 2.4px dot, kept 36px inside the edges) with an italic 17px Arc Light tag over its Arc Light Soft subline: "the Sun, below the hills", "the Moon, out of view", or "Earth, under your feet" (Earth is always marked so, under the meridian). In all three forms the mark is the one label that may sit below the floor: on a desktop at the horizon, on a phone on the far ridge just above the mark (its foot 8px over it), and on both with its subline, where the home page's phone Sun mark drops it.

### Three Readings and the Body Row

Under the hills, three columns read the selected body: Label Caps tradition name in Ink 3, a Reading-type sentence in Ink 2 with its values in Starlight Ink (440), Han in Arc Light at 1.45em, and the citation in 15px Arc Light Soft, shown but hidden from screen readers. Each column opens with a 0.7 Arc Light top rule; a column with a reading threads to the body, and a tradition that does not read the body says so in italic Ink 3 and has no thread. The body row, "Touch a body to light it" in italic Ink 2, lists the thirteen bodies as italic 18px words in Ink 3 over a Hairline; the lit one turns Arc Light over a 1px Arc Light rule. The row's words are buttons with a pressed state, the keyboard's and the screen reader's way to select a body; the drawings (the sky's bodies and tags, the bodygraph's rows, the grahas, the band's dots) are pointer targets. A tap, keyboard focus or a mouse resting 150ms selects. On phones the readings stack and the row scrolls sideways, bringing a focused body into view.

### Sky Band

Once the sky has scrolled past, a 56px band slides down from the top over 0.5s (at once under `?still` or reduced motion). It is solid Night Zenith down to 44px, fading out over the last 12px, so no word shows through it. On it the Sun's path is a 0.4 Arc Light line with every body on it by longitude (2.4px dots in Ink at 0.7; the lit body a 4px Arc Light dot in a 9px ring), and the lit body's name sits italic 17px Arc Light at the left gutter. Only the dots take the pointer. With the sky out of view, the threads run up to the lit dot.

### Chart Threads

One 1px Arc Light curve from each reading's top-left corner (0.8) and from each lit placement in the charts (0.42: a gate dot, a graha, the top of the lit month pillar) up to the foot of the selected body's ring or to its horizon mark, or to its dot in the band; a 3.2px foot dot in a 9px 0.25 ring, and a 2px pulse traveling each reading's thread over 3.6s. Threads part as the sky's lines do, a hard core under a feathered edge, around the words on the sky and, below it, the chart's words: the body row, the now strip, the chart headings and controls, the facts lists and the labels in the bodygraph and the Jyotish chart. The foot dots never part. On phones a stacked reading's thread climbs just left of its column's edge to the first reading's top before curving up.

### Bodygraph

Nine hairline centers (0.38 ink) on the ground color; a defined center glows faintly from within (Arc Light 0.26 to 0.04) with a 0.85 Arc Light edge; a center that depends on the birth time is dashed (2/2.5). All 36 channels as 0.16 ink hairlines; an activated gate lights its half of a channel as a 1.6px line at 0.55, both halves of a defined channel at 0.95 with a soft 4px glow, in Arc Light for personality and Cool Starlight for design (a gate both sides activate takes Arc Light). Gates sit where bodygraphs conventionally draw them. As in the comp, the activated gates on defined channels are numbered, 10.5px in Ink 3, each numeral carrying the Darkness Halo as a 4px Night Zenith stroke. The selected body's gates take a 4.2px dot in their side's light inside a breathing 11px halo at 0.12. On desktop the 13 activations run down both sides, design left and personality right: a 14.5px value (Cool Starlight at 0.62, Arc Light at 0.66; full light at 16px for the selected body) over its italic name. On phones only the selected body's gates are named, at 17px with the same halo, each set clear of the centers, the numerals, the dots and the numbers placed before it. The caption reads "design, about three months before" in Cool Starlight Soft and "personality, at birth" in Arc Light Soft, in meta caps.

### Rasi Chart

The South Indian square of fine 0.34 ink sign cells with meta-caps sign names; in D1 the nakshatra ring as 27 ticks on the border with the selected graha's (or the Moon's) nakshatra traced in 2px Arc Light; the ascendant marked by a vertical Arc Light line and "asc" in its cell. The North Indian diamond counts houses from the ascendant, the first in Arc Light; without an exact birth time the square stands in for it and says why. Each graha is a star in its color and size with an italic name; the selected one is ringed in Arc Light and breathes, and in the square its cell is washed at 0.12. Changing D1, D9 or D10 moves each graha to its new cell over 0.6s.

### BaZi Figure

The four Pillars (above), each with its hidden stems as small Ink 3 Han under it, each opened by a faint point, and the month pillar lit (Arc Light border, 0.1 wash, a soft glow) while the Sun is selected. Under them, the element balance as five lights sized by weight (an empty dashed ring for a missing element, "favorable" in meta caps under one), and the luck pillars on a hairline timeline with the current one in Arc Light and a "now" dot.

### Facts List

Beside each chart, its text equivalent: rows opened by a 0.12 ink hairline, a 9.5em label column in Ink 3 (stacked on phones), the value in 19px Starlight Ink, its detail in Ink 2, the sensitivity sentence in italic Ink 3, and what depends on the birth time in italic Ink 2; Han runs are marked as Chinese (`lang="zh-Hans"`). Each row carries its citation in Arc Light Soft, shown but hidden from screen readers, and a quiet "What is this?" that opens one plain line and is described by the fact's label and value (and what depends on the time, where that shows). A lit row takes a faint Arc Light wash from the left and its label and value turn Arc Light (Cool Starlight for design). Centers and channels, the 26 activations, clashes and the luck pillars one by one fold under a Label Caps summary with an italic "show" / "hide".

### Now Strip

"Right now" a step under Headline (300, clamp 32 to 48px), then the dasha levels, the luck pillar and this year's pillar as Event-style entries: a hairline, the dates in meta caps Arc Light Soft, the value at 21px, its label in Ink 3 (read first by screen readers); "Turning points ahead" in Label Caps over the next four.

### Conventions Panel

A level-2 heading holding a disclosure button, closed at first: "Conventions" (320, clamp 30 to 40px, underlined, Arc Light once open) with a meta-caps "for practitioners" line. Each convention is a row: its name over its tradition in meta caps, then its options as italic 18px words, the chosen one in Starlight Ink over an Arc Light rule, the default marked "default". While the chart recomputes the options fade to 0.55 and a status line says so.

### Stardust Gathering

When a chart figure first comes a fifth into view, it gathers from the birth mark's stardust: up to 560 grains (320 under 700px) start scattered inside the figure's own box, already more than half as bright as they will arrive, and drift on the birth mark's arcing paths onto the figure's lines (and the BaZi pillars' boxes), the figure fading in as they settle and the grains fading out as it does, so none is left on the finished figure. The whole gathering takes 1.5s, first grain to finished figure, on `/chart`; on `/reading` each page's figure gathers in 1.1s as the page comes in (a figure rendered on the server, as a Saints & Sages page's first, waits unseen for the page's script and then gathers, so it never shows and vanishes; under reduced motion it shows at once), so a turn feels like a page rather than a wait; the home page's birth mark keeps its 2600ms pace. A thread from a figure still gathering waits at opacity 0 until the figure has formed, then fades in over 0.28s, and a pulse sets out only once its thread has faded in. Reduced motion or `?still` show the figure at once.

### Engine Failure

When the engine cannot start: a Headline-weight title (300, clamp 32 to 48px), one plain sentence of what happened and that the birth details are kept, and the page's only Ember pill (the site's own `.go`), "Try again". When only "Right now" cannot be worked out, the now strip holds the same state; the two never show at once.

### Book of Pages

A reading as a book, one page at a time: each section of the pasted reading is a page, words before the first section an untitled "Opening", then a last page, "Then and now". The header under the band holds the brand (24px, with the mark), the running head ("name · title", italic 16px Ink 3, centered) and the quiet "Your chart" and "Your profiles" (17px Ink 2, gap 26px). The first page carries the Page Title, an italic 18px Ink 2 line under it (56ch) and, once kept, an italic 16px Arc Light Soft notice; later pages open with their heading. The figure is drawn above the heading (`order: -1`) but read after it, and the text follows in the reading's own type, paragraphs 22px apart, a rule as a 0.1 ink hairline; the leaf stands at least 560px. "Then and now" closes with the chapter's line, the colophon (italic 16px Ink 3) and quiet 17px actions (Print the keepsake, Copy the text, Show the prompt, Delete this reading, which asks once inline and focuses "Keep it"). The contents column: "A new reading" behind a 12px plus (on a master's page, "Saints & Sages", a quiet link back to the index behind a 16 by 12 left arrow (1.3 stroke), in its place, with no earlier readings) as a 17px Ink 2 quiet button (Starlight Ink over an Arc Light underline while the menu is open), the pages as 18px Ink 3 buttons (padding 8px 0 8px 18px; Ink 2 on hover), the current one Starlight Ink with a 5px Arc Light dot in its Lit point glow, read ones a 3px Arc Light Soft dot, then "Earlier readings" in Label Caps over 16px dates with what and by whom in italic 14px. While a reading is written the pages still to come are listed after those begun, matched by name, roman 18px Ink 4 with no dot and nothing to turn to (said "still to be written" to screen readers), "Then and now" and, after it, "Your questions" among them; "A new reading" and the earlier readings wait (Ink 3, no underline, `aria-disabled`) until the writing ends. Every change of view the visitor asks for (a reading opened, kept or deleted, the menu) is drawn from its top at once (`scrollTo` with `behavior: 'instant'`), focus going to its title; never a smooth scroll from where the last view was. On a phone the running head goes, the nav tightens (gap 18px, 16px), and the contents become a row over a 0.1 hairline (18px under it, 26px after): the pages wrap as 16px words (gap 2px 14px, the dot 12px in) and earlier readings show only their dates (gap 2px 18px), the rest kept for screen readers.

### Folio and Page Turn

The book's foot, at the text's 62ch measure, 48px under it over a 0.1 hairline (16px above its row): the previous page's title behind a 20 by 12 arrow (1.5 stroke) at the left, the next page's before one at the right, both 18px Ink 2 turning Starlight Ink over 0.25s, and "3 of 7" between them in meta caps 13px Ink 3, announced politely. At the first and last page the missing button keeps its place hidden, so the folio never shifts; on a phone only the arrows show. A page turns by those buttons, the contents, the arrow keys (not while typing, not with a modifier) or a touch swipe (60px across, under 40px up or down; the leaf keeps `touch-action: pan-y pinch-zoom`). Focus goes to the new page's heading. The new page comes in at once, with no fade, and if its top has scrolled under the band it is put in view instantly at the 88px scroll padding. The old page's lines become dust on a fixed canvas that exists only during the turn: up to 40 grains a line (one per 14px of its width) as 1.4px squares of rgba(255 232 196) drawn additively, drifting up as they fade linearly from 0.75 to 0 over 620ms (`DISSOLVE_MS`). The page's figure gathers over 1.1s (Stardust Gathering) and the band glides to its bodies. Under reduced motion or `?still` the page simply changes: no dust, no gathering.

### Frontispieces

Each page opens with a figure drawn from the chart, 30px over its heading, the parts the page's tags fall on lit; figures name things in italic 13px (Arc Light when lit, Ink 2 otherwise) and caption themselves in lowercase meta caps 13px Ink 3 (11px inside an SVG). Page one (the core) carries **the three charts as the key**: the bodygraph, the South Indian square and the four pillars side by side (gap 24px, 14px on a phone; each up to 132px), drawn in 1.4px non-scaling Ink 4 lines (channels at half that), a defined center washed Arc Light at 0.12 under an Arc Light Soft edge and a defined channel in Arc Light Soft at 0.6; what the page cites lights at an Arc Light 0.22 wash with an Arc Light edge (a channel at 0.9), a lit sign names its grahas in italic Arc Light, other grahas are small Ink 3 dots, the lagna is an Ink 3 stroke across its cell's corner, the pillars' Han is Ink 2 (Arc Light when lit), and an uncertain center or unknown pillar is dashed 3/4; each caption is led by its tradition's mark in Arc Light Soft (11px, 0.08em on a phone). **The channels** (gifts): the bodygraph at 150px (112px on a phone) beside the defined channels as italic 17px Arc Light names ("channel 34–20", line 1.7), each lit at 1.8px and 0.9, captioned "two channels" (", whatever the birth time" without one). **The time figures**: this chapter as two hairline timelines across the page's width (168px tall, 24px in from each side), the maha dashas over the luck pillars (the pillars alone without a birth time), sixty years from the birth or from 45 years before the reading, 8px ticks, the reading's own spans in 1.6px Arc Light at 0.85, dasha names italic over the line and pillar Han at 15px under it, and "you are here" as a dashed 2/4 Arc Light line at 0.5 with a 3.4px Arc Light dot on each timeline and its italic Arc Light label kept inside the page; the year ahead as a 0.42 Arc Light arc rising 70px over twelve months, its dated turns 2.2px Ink dots at 0.55 (3.4px Arc Light when cited), names taking turns above and below with 8px between them (Han names in the Han face, roman), months in meta caps 11px at the foot, and under 500px only the cited turns named. **Where you belong**: the Birth Earth, 34px over the heading, in its own full width and with its own opening. **The question**: the visitor's own words as an italic 300 blockquote (clamp 30 to 46px, 1.15, Starlight Ink, balanced) over "you asked, in your own words". **Then and now**: the sky at the birth and the sky the day the reading was written as two hairline rings (radius up to 62px, at 27% and 73% of the width), bodies as 2px Ink dots at 0.5, the bodies whose moments the reading cites 3.6px Arc Light and named, each ring's names kept to its own half, starting 9px outside the ring beside their body and, where one would meet another name or sit on a body, moving a line (13px) down or up, then two, still hugging the ring; Earth and the south node are left out, and a sky not yet worked out draws no ring.

### Citation Marks

A tag is a point of light in its tradition's mark, drawn in SVG, never a font character: a 14px box (viewBox -7 to 7) holding a bodygraph center's triangle for Human Design (`M0 -4.5 L4.7 3.3 H-4.7Z`), the North Indian diamond for Jyotish (4.5 half-diagonal), an upright pillar for BaZi (4 by 9.2, 1.4 radius) and a round point for the sky's own facts (radius 3), in Arc Light Soft over a 7px halo at Arc Light 0.07. Found tags of one tradition side by side gather into one mark that names each chart row once. Each mark is a button (18 by 14, `vertical-align: middle`, its target widened 12px up and down and 6px aside) named for its tradition and facts; on hover or open it turns Arc Light with a 0.18 halo and its Lit point glow, over 0.3s. A tag not in the chart keeps a mark of its own, hollow, a 1px Error outline with no halo, followed by an italic 15px Error "not in your chart"; a tag yuhd can't read is a hollow 3.6px ring in Error with "not a citation yuhd can read"; a tag this device couldn't check is a quiet hollow Ink 3 ring, never the Error color. One mark is open at a time.

### Fact Note

What a mark rests on, opened under its sentence across the text's measure (62ch; margin -8px 0 26px, padding 12px 18px 14px): a tinted wash, `linear-gradient(90deg, rgb(255 226 180 / 0.06), transparent 80%)`, never a box or border, settling 4px down as it fades in over 0.45s (at once under reduced motion). A meta-caps 13px Ink 3 line leads with a 12px mark and the fact's section or tradition, then each fact as 19px 420 Arc Light, its detail 17px Starlight Ink, what that kind of fact is in 16px Ink 2 (line 1.5) said once for facts of one kind, "Your chart now reads this differently." in Error where it does, and a quiet 16px "See it on the chart". On the page of a globe a mark that names a line lights it as the note opens, and the note offers "See it on the globe" or, for a place, "See the sky from there". A tag not in the chart or unreadable shows the raw tag in Error and one plain sentence; an unchecked one in Ink 2.

### Braid

Three hairline strands, Human Design, Jyotish and BaZi, run down the gutter beside the page (an SVG 64px wide, 78px left of the page and as tall as it; lanes at 14, 32 and 50px), each a 1px Starlight Ink line at 0.26 headed by its 14px mark in Arc Light 21px above the top. At each paragraph whose found marks draw on more than one tradition, those strands leave their lanes 46px above it, meet in the middle and return 46px below, never running back up the page; the knot is an Arc Light dot (radius 2 plus 0.8 for each strand) inside an Arc Light ring at 0.22 (radius 8 plus one for each). It is computed from the tags, never drawn for effect, and redraws when the page turns, a note opens, the window resizes or the fonts land. On a phone it is a single narrow strand at the page's left edge (22px wide, 28px out, lanes at 4, 11 and 18px) without head marks. It does not print.

### Reading Constellation

The bodies a reading cites, where they stood at birth, on a 220 by 180 figure: their longitudes on an ellipse (92 by 72) drawn as a Starlight Ink orbit at 0.08, joined by Arc Light lines at 0.42 in the order the reading first cites them. A star still to be read is 1.2px Ink at 0.18; once read it is Arc Light, 1.8px plus 0.6 for each citation (up to 4 more), and the current page's stars are ringed 6px out in Arc Light at 0.35. Names are italic 12px Starlight Ink at 0.6, set at the first place near the star (14px under it, 6px over it, then 13px further each way), above the figure's 180px foot, clear of the names before it, of every other star by its drawn size (its 6px ring included while its page is read) and of every line not drawn to its own star; failing that, clear of names and stars across a line, then of names alone; a name may run out past the figure's sides into the margin, and each carries the Darkness Halo as a 4px stroke of the Ground under its letters (`paint-order: stroke`, round joins), so a line passing under a name stops short of it. An italic 15px Ink 3 caption sits under it, centered. It grows page by page and completes on "Then and now", unringed. In ink on the keepsake's cover: a #d8d4cb orbit, #8a6a3a lines (0.8px at 0.9), #1b1b1f stars and #4a4740 names on a paper-white (#fff) stroke.

### Reading Sky Band

The 64px band fixed across the top of `/reading` (Night Zenith to 82%, fading out below; never a pointer target; hidden in print). The Sun's path runs from −180° to 540°, sized so the screen shows about 300° of it, as a gentle wave (8px either way of the band's middle) in a 1px Arc Light line at 0.32. Every body of the birth sky sits on it by longitude as a 2.2px Starlight Ink dot at 0.55; the lit ones (the page's bodies, the menu's chosen questions, a checked paste's bodies, on "Then and now" those whose moments the reading cites) are 3.8px Arc Light dots in 9px Arc Light rings at 0.5, and the band is slid so the shortest stretch of path holding them sits at the screen's middle (with none lit it rests at 270°). Lit bodies are named in italic 15px Arc Light, centered on their dots (a name near the screen's edge comes in to stay whole, 4px inside it), west to east, taking turns above (10px) and below (19px) the line; room is measured by each name's width (7.2px a letter, 10px between names on one side), and a name with room on neither side is left off, its dot still lit. It glides 1.1s on the house ease, ending as the page's figure gathers; under reduced motion or `?still` it jumps.

### Mark Threads

An open mark draws one 1px Arc Light thread at 0.62 to each of its bodies on the band, with a 9px Arc Light ring at 0.25 around the mark: it drops into the gap under the mark's line (0.52 of the line height down), runs out 14px past the page's edge, climbs beside the page, and bends in its last 90px up to the body, ending 9px under it, outside the band's ring. Threads part, as the chart page's do, around the words they cross, a hard core at each word under a 6px feather: the running head and nav, the contents, the page's text and the band's names, but never the mark's own paragraph. No thread runs to a body the band holds off the screen, and none is drawn while the mark has scrolled under the band. They follow scrolls, resizes and page turns, and do not print.

### Reading Menu

A new reading is a page of the book: "A new reading" in Page Title, the core line in italic 18px Ink 2, then any note (a rough birth time, a chart read before) in italic 16px Ink 2. "Choose up to three" (Label Caps) heads the questions in two columns (one on a phone; gap 2px 28px), each a button over a 0.08 ink hairline (padding 10px 0 10px 18px): an 18px Starlight Ink label over its italic 15px Ink 3 question, led by a 7px hollow Ink 4 circle that fills Arc Light in its glow when chosen, the label turning Arc Light; at three, the rest drop to 0.45. An italic 15px Ink 3 line counts what is left. "What it will read" follows as "the sky above lights what it will read" (meta caps 13px Ink 3) over the placements, each 16px Ink 2 led by a 10px mark in Arc Light Soft, while the band lights them. One question of the visitor's own is an underlined line (italic 420 21px/1.6, Ink 3 rule turning Arc Light on focus, Arc Light caret, 62ch); the voice is a row of 19px Ink 3 words, the chosen one Starlight Ink over a 1px Arc Light rule, focused with a 1px Arc Light outline 4px out. "Take it to a chat" opens over a 0.1 hairline (44px above, 22px within) with the data note ("Nothing leaves this device until you paste it.", italic 16px Ink 3), then the actions (gap 14px 26px): Copy prompt as the one Ember pill with its arrow, waiting until the charts are worked out; ChatGPT, Claude and Gemini as quiet 17px Ink 2 links with an 11px out-arrow (gap 22px), each opening a new tab; and Download, a quiet button that holds at 0.55 with a progress cursor while the charts are drawn. A status line in italic 16px Arc Light Soft says what happened; a refused clipboard shows the prompt in an underlined 14px box to copy by hand. Once a checked reading waits to be kept, the free path is opened, or a pasted key has listed its models, Copy prompt turns quiet (19px Ink 2, no arrow). The foot holds three paths, each opened by the same 0.1 hairline (44px above, 22px within): "Take it to a chat", then "Or have it written here, free" (Free Path, drawn only while the free service answers), then "Or write it with your own key" (Own Key). On a later visit with a key held or remembered for the last chosen provider, the order turns: "Write it with your key" leads and the chat path follows, quiet.

### Place Sentence

"I live in *city*, and I wonder about *city*." opens the menu's "Where you belong" once it is chosen (Sentence, 330 at clamp 22 to 27px/1.75, Ink 2). A blank waits with its word (italic Ink 3 over a 1px Ink 3 rule, at least 3em), shows the chosen city by name alone (420 Starlight Ink) and, typed into, turns its rule Arc Light over a 0.06 wash. The list hangs under the sentence across its whole width, over what follows, on the Ground behind a Hairline rule (italic 18px Ink 2, 9px above and below each row, Arc Light when lit), so nothing moves as it opens. A quiet italic 17px "Add another" takes the second and third place wondered about. The note under it (italic 16px Ink 3) says both are optional and where they go, or what to do about what was typed. A question typed above it that sounds like one about a place offers the map in one italic 16px Ink 2 line, and never adds it by itself.

### Places Lived

One quiet italic 17px Ink 2 line under the Place Sentence, "Add places you've lived", and nothing more until it is pressed. Each city is then a sentence of its own, "I lived in *city* from *year* to *year*." (330 at clamp 19 to 22px/1.9, Ink 2), its city a blank like the sentence's and its years 2.4em blanks in roman, up to six, with an italic 16px Ink 3 "Take out" after each. The note under them (italic 16px Ink 3) says where they go, or what to put right once a year has been left, never while it is typed. "Which felt most like home?" follows in the rows' own size: the visitor's places as a row of 19px Ink 3 words, the chosen one Starlight Ink over a 1px Arc Light rule as with the voices, and "I can't say" last; two different cities of one name each say which they are, "Portland (where you were born)" and "Portland (2010 to 2018)". Only its answer brings the list: a city whose line and chapter belong to one planet first, its name in Arc Light, the rest in the order they were lived in, 17px/1.5 Ink 2 with each name in Starlight Ink and "Show Jupiter's line" as a quiet underlined button; then what the visitor said, in italic 17px, and how often lives meet a line by chance, in italic 15px Ink 3. A reading keeps the same list under its lines, headed "Where you've lived" (Label Caps).

### Birth Earth

The figure of "Where you belong", on the menu and at the head of its page: the Earth as it was lit at the birth, day and night, its city lights today's, circled at 1.4 radii by the seven bodies on the Sun's path (Arc Light at 0.62 in front of the sky, 0.26 behind or across the globe), over the real stars. No borders are drawn. It fades into the Ground at every edge on a wide screen (110px at the sides, 90px at the top) and at the top on a phone, so it never reads as a box; up to 520px tall, or 0.73 of its width (1.02 under 500px). **The seven lines** are 1px Arc Light at half strength inside a faint glow as wide as a birth time rounded to five minutes allows; the chosen one is 1.6px at 0.95 and breathes, the rest falling to a third. A time known within 15 minutes draws each as a band, and one known less draws only the latitude each body passed over, dashed 2/4. "Show every line" adds the other 21 in 0.8px Ink at 0.22, named in 13px Ink 3. Names are One Sky Tag italics with the Darkness Halo: lines 14px Arc Light Soft beside where they run, bodies 14 to 15px Ink 2, the visitor's places 16px Starlight Ink by a ringed dot; none crosses another, and one with no room is left off. **A life's thread** joins the birthplace, the cities lived in and home, in order, by the shortest ways: 1.2px Ink at 0.8 in a running stitch, 5 sewn and 4 under, so it is never taken for a line of the sky, which is unbroken and Arc Light; its cities are 14px Ink 2 names by plain dots. Under it a meta-caps 13px Ink 3 caption gives the clock at the birthplace, then an italic 17 to 18px Ink 2 line says what is shown, balanced and centered (46ch).

It opens in 2.6s once a third of it is on the screen: the Earth turns in from the west, the Sun's path is drawn, the lines come up. A finger or the pointer turns it (sideways on a touch screen, where up and down stay the page's), the arrow keys turn it 12° at a time, and it rests facing latitudes from which the path stands open as a ring. **Standing in a place** goes down to it in 2.6s, the globe growing until its edge is the horizon and the home page's sky and hills take its place; from there the birth moment holds still while the sky turns to another place's in 2.2s, and the daylight can be lifted. Reduced motion and `?still` show each end at once. Off the screen it draws nothing.

### Strong Lines

Everything the globe shows, in words: after the figure on the menu, and after the page's own words in a reading, headed "The seven lines" there. Seven buttons in the menu's own question style, two columns (one on a phone): the line's 18px name, why it leads in meta caps 13px Arc Light Soft ("your ruling planet", "your chapter until 2029"), what it is for in italic 15px Ink 3, and the cities close to it in roman 15px Ink 2. Then the visitor's places, BaZi's direction and Human Design's silence, 17px Ink 2 with each name in Starlight Ink; how close "close" is; "Show every line"; and "Where this comes from", folded, which says what is classical, what is modern and what is ours.

### Paste-Back

"Bring the reading back", over the same 0.1 hairline, says it is checked here and nothing is sent. Where several prompts wait, a radio list (17px Ink 2, the copy time in italic Ink 3, Arc Light accent) asks which it answers. The paste is an underlined box (380 16px/1.55 Ink 2, at least 132px, Arc Light rule and caret on focus) with a quiet 19px "Check it" under it; a problem shows in italic 16px Error. A checked paste shows its summary line in meta caps 14px Ink 2 ("80 citations · 78 in your chart · 1 not found · 1 not readable", the last two only when there are any), the found count in 600 Arc Light, what the check caught in roman Error, then the first page as it will read, marks live, and Keep it as the page's one Ember beside a quiet "Paste again". On checking, the band lights the checked reading's bodies and glides to them while each mark's 14 motes fly 1000ms (`FLIGHT_MS`) along an eased arc (out-cubic, rising 60px midway) to those bodies' new homes, shared among them, each dimming as it nears and fading out over the last fifth. A found tag with no body there glows at its own mark, rising about 22px; a tag not in the chart sinks about 60px as it fades, in the Error color. No mote flies to a home off the screen. Under reduced motion or `?still` there is no flight.

### Line Field

A single line asked of the visitor in the menu's foot (the free path's email and code, the own key's key): 19px Starlight Ink, padding 6px 0, up to 30ch, transparent, a 1px Ink 3 bottom rule, radius 0, no native appearance. On focus the rule turns Arc Light over a faint Arc Light wash (`rgb(255 226 180 / 0.06)`), never a box or ring; refused, the rule is Error.

### Free Path

The menu foot's second path, under "Take it to a chat" and opened by the same 0.1 hairline: "Or have it written here, free" in Label Caps (Ink 2), then the status line at 19px Starlight Ink: "A free reading is open now.", "The next opens at 7:00 am." or "Free readings are paused for now.". Only while one is open does a quiet 19px "Ask for a free reading" follow. Opened, the data note in Note type (Ink 3, 58ch: "Your chart, your question and any places you name pass through our server to Anthropic or OpenAI, which writes the reading under its API terms, and aren't kept. We keep a hashed email and the date for 30 days, a hashed internet address for the day, and a hash of the chart for 7 days."), then the two stages, each a line field with its Label Caps label:

- **The email.** "Your email" over a line field (Line Field), its note in Note type, Ink 2 (56ch, 10px under): "We'll email a six-digit code. …", then Send me a code (26px under, gap 14px 26px).
- **The code.** The email's field gives way to the neutral line in Note type, Ink 2: "If this address can have a free reading, a code is on its way to …, holding one for you until …. If it had one in the last 30 days, the email says when its next opens." It never says whether the address has had one. "The code" over a line field up to 11ch, 0.24em, with lining tabular numerals so a 0 never reads as an o, then Write my reading, then quiet 17px Ink 2 "Send another code" and "Use another address" (22px under, gap 6px 26px).
- **Refusals** show under the button that asked, in Problem type, Error, `role="alert"`; a wrong code marks its field in Error and points at why.
- **Held.** A verified reading that couldn't start comes back here held: its problem line, then "Write it again". The page returns to it with focus on Write it again, the section centered in view at once, never by a scroll from the menu's top.
- **The check.** Turnstile renders into a container under the stage (18px above once it holds anything), interaction-only, so most visitors never see it.

While the path is opened, Send me a code, Write my reading and Write it again are the Ember with its arrow, and Copy prompt and the own key's button turn quiet; a checked paste waiting, or a key that has listed its models, turns them quiet in turn (19px, no arrow).

### Own Key

The menu foot's third path, under the free path and opened by the same 0.1 hairline: "Or write it with your own key" in Label Caps (Ink 2), folded to its providers until one is chosen. The providers are 19px Ink 3 words (gap 6px 22px, padding 4px 0, Ink 2 on hover), the chosen one Starlight Ink over a 1px Arc Light rule, as the voices are; under them "On this computer" in Label Caps with its servers (Ollama, LM Studio) the same way. Nothing is asked of a server until it is chosen. The chosen provider's data note follows in Note type, Ink 3, naming it in roman 480 Ink 2: "Your browser sends the prompt straight to **Anthropic**. yuhd's server never sees your key or your chart." (for a server: "…straight to **Ollama**, on this computer. Nothing leaves it.").

- **The key.** A Label Caps "Your Anthropic key" over a masked line field (19px Starlight Ink, 0.04em, padding 6px 0, up to 30ch, a 1px Ink 3 bottom rule turning Arc Light on focus, over a faint Arc Light wash, and Error when the key is refused (Line Field); the placeholder italic Ink 3, "Paste it here", or "Held for this visit; paste another to change it"), with a quiet 16px Ink 2 "Make one at platform.claude.com" beside it (gap 10px 22px), opening a new tab and carrying the chat links' 11px outbound arrow. A key is taken 250ms after the last keystroke.
- **Remember on this device**, 17px Ink 2 behind its check box (Shapes), 18px under the field; ticked, its warning in Note type (Ink 2, 56ch, 28px in): "Kept in this browser until you forget it. …". A browser that won't keep it says it is held for this visit only.
- **The model.** "Model" in Label Caps beside the chosen name as a trigger: 19px Starlight Ink over a 1px Ink 3 rule, like the key field's, with a 12 by 7 caret in Ink 2 that turns 180° over 0.2s on the house ease while the list is open. Before a key it is italic Ink 3, "Paste a key to see its models" or "Asking for its models…"; a server not yet reached offers a quiet "Ask Ollama for its models". Opened (up to 46ch, Escape closes it), the list the provider gave: "Recommended" (Label Caps 13px Ink 3) first, each 18px Ink 2 name (padding 7px 0 7px 18px, Starlight Ink on hover or focus) over its italic 14px Ink 3 line from the preset ("the model these readings were tuned on"), then "Everything else this key can use" by name; the chosen one is Starlight Ink led by a 5px Arc Light point in its Lit point glow (8px). Choosing returns focus to the trigger.
- **Write my reading**, 30px under the model: the Ember pill once the key's models are listed and the charts are worked out, otherwise a quiet 19px button (Ink 3, no underline, while it can't write). A problem shows under it (Problem type, Error, `role="alert"`); a problem with the key or the model keeps the form open, the list opened for a model the key can't use.
- **OpenRouter** offers a quiet "Connect OpenRouter" first, with its line in Note type ("Sign in there and come back with a key: nothing to copy. It starts with a $5 spending cap, …"); the paste path, "Or paste an OpenRouter key", is set 48px under it as a second way in.
- **A server on this computer** shows its start line before the visitor tries, in Note type, with the browser's rule and that Safari can't reach it; a problem reaching it takes the line's place, so it is said once.
- **Write it with your key.** On a later visit with a key held or remembered, the section leads the foot: Label Caps "Write it with your key", "Anthropic · Claude Opus 5.5" at 18px Ink 2 with a quiet "change", the data note, Write my reading as the Ember, then 15px italic Ink 3 "Your key is remembered on this device." (or "held for this visit only.") with a quiet "Forget it", which returns to the form with the key's field focused.

### Writing Book

A reading written with the visitor's key fills the book as it arrives. The leaf opens at once with the Page Title and, under it, the italic 18px Ink 2 line "Being written by Claude Opus 5.5, with your Anthropic key." led by a 6px Arc Light point in a 10px glow at 0.8 that breathes (opacity to 0.45 over 2.4s); ended, it says whose reading it is: "A gentle reading of Tokyo test's birth moment, written by Claude Opus 5.5 with your Anthropic key." A free reading says "Being written by Claude Opus 5.5, free." and, kept, "A gentle reading of …'s birth moment, written free by Claude Opus 5.5, kept December 24, 2026.", the model's name always joined by a no-break space. The newest page's words end in the **writing point**: a 7px Arc Light dot, 4px after the last word, in a 12px glow at 0.55, breathing over 1.6s; under reduced motion or `?still` it rests, lit and still. A visitor on the newest page follows the writing to the next; one who turned back stays. Each mark lights as its tag completes: its shape rises from no fill in a 6px Arc Light glow at 0.9 to its own light over 0.9s (`light`), only for marks completed while their page is in view (a page turned to shows its marks settled), and never under reduced motion. A half-written tag shows nothing until it closes, bold and italic runs arrive in their weight (the open run is closed as it is drawn), and a heading waits for its line to end, so a page's name arrives whole and the contents never spell it out.

**The foot**, 40px under the text over a 0.1 hairline (16px above its row, gap 12px 24px, spread to both ends): the tally in meta caps 14px Ink 2 ("603 words · 42 marks · all in your chart"; "Waiting for its first words" before any; with misses, "… · 40 in your chart · 1 not found · 1 not readable"), its mark count in Arc Light at 600 and what missed in Error, and Stop, 18px Starlight Ink behind its square. On a phone the writing foot holds the screen's bottom (`position: sticky`) across the gutters, padding 30px over 12px plus the safe area, on a gradient from transparent to the Ground in 22px, its tally at 12px and 0.1em.

**How it ended.** Stopped early, the foot says so in italic 17px/1.5 Ink 2 (46ch), "Stopped early, partway through your gifts.", with Keep it as the Ember and a quiet 19px "Write it again"; focus goes to Keep it, and the foot is brought into view at once, never by a long smooth scroll. Leaving it for another place in the contents keeps it first, marked stopped early. A reading that ran out of room ("It ran out of room partway through …"), that the provider stopped, or whose connection closed is ended the same way. Kept, the reading's line under its title adds "Stopped early: it ends partway through your gifts." and the keepsake's kept line "· stopped early". A stream that broke with a problem keeps its words: the problem at the foot in Problem type, Error, then "What it wrote before it stopped is here: keep it, or write it again." at 16px Ink 2, with Write it again as the Ember and a quiet "Keep what came". A problem before any words returns to the menu, the problem under the button that asked. A free reading is written once, so one stopped, ended or broken partway is kept at once, marked stopped early, its kept note saying why ("Stopped early, partway through the core." or the problem, then "Kept on this device…"); one stopped or broken before its first words returns held to the free path.

### Your Questions

The book's last page, after "Then and now" and listed in the contents, with no figure. The lead in italic 18px Ink 2 (56ch, 40px under): "Ask what the reading left open. Each answer is checked against the chart this reading was written for." Each question is italic 19px Ink 2 (58ch, 34px above, 14px under) under "You asked, December 23" in Label Caps 13px Ink 3, roman; the question being answered carries its date too. Each answer is reading prose with its marks, checked against the reading's own IDs; one being written ends in the writing point, and the kept turn takes its place when it is kept, so nothing moves. Then the ask box, 40px down over the 0.1 hairline (22px within): "Ask about this reading" in Label Caps Ink 2 over an underlined box (18px Starlight Ink, at least 84px, up to 62ch, a 1px Ink 3 rule turning Arc Light on focus; placeholder italic Ink 3, "One question, in your own words"), and Ask, the page's Ember, lit at rest; it waits only while the chart is rebuilt. While an answer is written, Stop (18px Starlight Ink behind its square) takes Ask's place, the focus going with it and back to the box once the answer is kept, and the question waits in the box in Ink 3, not to be edited. Pressed empty, it puts the visitor in the box and says "Write your question first." (Problem size, Ink 3). A question that sounds like one about a place adds one italic 16px Ink 2 line under the box: a new reading with "Where you belong" can read the map, and "Start one" opens the menu with it chosen. Under it, in italic 15px Ink 3, what it asks with: "Asked with your Anthropic key, Claude Opus 5.5, with the prompt, the reading and these questions so far." (a server: "with Ollama on this computer"), the model named as the provider names it where the preset knows it, else by its ID. A free reading's questions are counted: "Asked of Claude Opus 5.5, free, with the prompt, the reading and these questions so far. 2 questions left.", and after the last, "That was this free reading's last question.", Ask then closed. Once its 7 days are over, or on another device, the line says "A free reading's questions can be asked for 7 days after it was written, on the device that asked for it. To ask more, paste your own key under A new reading." With no key held the line says "To ask, paste your own key for a provider under A new reading, then come back to this page."; while the reading waits for its chart, or can't be asked about here, it says that instead. A chart still being rebuilt says "Ask waits while this device rebuilds the chart this reading was written for." and one this device couldn't rebuild says it can't be asked about here, both at Problem size in Ink 2; a failed answer's problem is in Error in words of its own (an answer that ran out of room, was stopped, or lost its connection was not kept), its question kept in the box. A reading this device couldn't check draws its answers' marks as unchecked rings.

### Keepsake

Hidden on screen; when the page prints, it is all that prints, in ink on white (Paper inks) with 22mm by 20mm page margins, its text 380 11.5pt/1.55. The cover stands on its own page, centered: the reading's constellation in ink (220px), the title at 40px 300, then the birth line and "Kept …" in italic. Each page follows under a Label Caps 11pt heading, paragraphs 12px apart, each mark printed small (7px) in a 0.66em superscript with its note number in the warm ink; marks naming the same rows share a number, and a tag not in the chart prints hollow in rust. "What it rests on" starts a new page: every note numbered (0.92em), led by its 9px mark, as "Human Design · the facts", or "⟦tag⟧ is not in the chart" in italic rust, then the colophon in italic 0.9em over a hairline, ending "yuhd.com". A reading with questions prints "Your questions" after its last page, before "What it rests on", under the same Label Caps heading: each question under "You asked, December 23" in Label Caps 9pt (#5d5a52), the question in italic, each answer as its prose with numbered marks whose notes join the list.

### Chart Images

Download saves the prompt with three PNGs (the bodygraph, the D1 in the visitor's chosen style and the four pillars), each drawn from the chart page's own figure (BaZi's from an SVG of the same pillars) mounted off the screen at 640px, still, with the Sun selected. The figure's SVG is copied and each element's page style (fill, stroke and their opacities, widths, dashes, paint order, fonts, anchors, transforms: what draws it) is frozen into the copy through the CSSOM (`style.setProperty`, since the site's CSP takes no style attribute set as text); the night ground (#03050b) is laid under it at its viewBox, and the font subsets its words need are carried as `data:` `@font-face` rules, only the unicode ranges that hold its text. The copy is drawn to a canvas from a `data:image/svg+xml` address (the CSP takes no `blob:` image), after a 150ms wait for its fonts, at twice its size, and saved as PNG. If it can't be drawn, the status says Copy prompt still works.

### Index Birth Skies

The Saints & Sages index shows each master by the sky he was born under, one entry under another, oldest first, each opened by a 1px Ink 0.14 rule and wholly one link to his page. **One zodiac:** every sky runs 0° Aries at the left edge to Pisces at the right, so a longitude falls at the same x in all three; the signs are named once along the top of the stack in lowercase meta caps 12px, Ink at 0.5 (4.6:1 on the ground, quiet but readable), at each sign's middle (three letters under 860px), and each sky carries a 10px Ink 0.16 tick across its path at each sign's start. **The sky** (72px tall, 64px on a phone, the drawing's units the screen's pixels): the Sun's path as a gentle wave (12px either way; 9px on a phone) in a 1px Arc Light line at 0.42, the planets to Saturn and both nodes on it by longitude as Ink dots at 0.6 (2.2px; a body the reading cites 1.8px plus 0.45 for each citation, up to 5px), and the Sun lit, a 4px Arc Light dot in a 9px Arc Light ring at 0.5, named "the Sun" in italic 15px Arc Light 15px to its side (to its left within 90px of the right edge). **The honest Moon:** where the birth time is unknown the Moon is the arc it crossed that day along the path, a 4.8px round-capped Ink stroke at 0.6, named in italic 13px Ink 3 22px under it ("the Moon, somewhere that day"; "the Moon, that day" on a phone) when it spans more than 4°, the name brought in to the edge within 110px of it; Lahiri Mahasaya's "about 9 in the morning" makes an arc of about a degree, left unnamed. Under the sky: the name in Entry Name, the dates and tally in meta caps 13px Ink 3 ("1893 – 1952 · 62 marks, all in his chart"); at the right the reading's title (330, 24px; 21px on a phone) over its first sentence in italic 18px Ink 2 (17px on a phone). Hover or focus underlines the title in Arc Light (1px, 0.2em offset); focus takes the house outline 6px out.

**The constellation.** The entry hovered or focused (on a screen without hover, the entry crossing the middle tenth of the screen as it scrolls) draws its reading's constellation over its sky: arcs in Arc Light at 0.55 joining the bodies in the order the reading first cites them, woven alternately over and under the path (lift 7px plus 0.07 of the run, at most 0.42 of the sky's height); the cited bodies turn Arc Light, and each is named in italic 13px Arc Light at 0.85, 20px under its body or, if that is taken, 12px over it, inside its own sky, clear of the other names, the Sun's and the Moon's words and every body; a name with no room is left out, its body still lit and joined. The lit master's life brightens on the ruler.

### Lives Ruler

The masters' lives on a ruler of years, 1820 to 1960, beside the index's title: a 1px baseline in Ink at 0.22 with 6px Hairline ticks every 20 years, each year under it in Ruler Year at Ink 0.5; above it each life is a 1px Ink line at 0.47 from a 2.2px filled dot (born) to a 2.2px hollow ring (died), rows 18px apart (24px on a phone), named in 13px roman Ink at 0.62 just before its span (over it on a phone). The lit entry's life turns to a 1.6px line at 0.85 and its name to Starlight Ink, over 0.4s on the house ease. It is a figure with a spoken label ("Lahiri Mahasaya, 1828 to 1895; …").

### Also in the Series

The masters whose births aren't dated close the index, after a 1px Ink 0.14 rule 56px down: "Also in the series" in meta caps 13px Ink 3, then each master under a dotted line where a sky would be (a gentle full-width curve, dashed 2/7 in Ink at 0.22), his name in Undated Name and, in 17px Ink 2, "6th century BCE, by the old telling. No dated birth, so there is no sky to read." with a quiet "His episode". They close the page so the drawn skies keep the first view.

### Born Line

A master's reading opens on his name above the title (330, 24px, Ink 2, 10px over it), then two 18px Ink 2 lines with lining tabular numerals: "Born January 5, 1893, in Gorakhpur" followed by the grade ("reported") as a quiet link in meta caps 13px, and "Died March 7, 1952 · birth time not recorded". The grade turns the book to About this reading and puts focus on the date note there, centered at once. Then "A reading of his birth moment, written by Claude Opus 5.5 from his charts, without his name." in italic 18px Ink 2 (56ch, 40px under), ending in a roman quiet "About this reading" that turns there. The book's header keeps the running head and holds "Saints & Sages" and "Your profiles" as its quiet nav.

### About This Reading

A master's last page, in place of "Then and now", opened by **the sky he was born under** (FrontisBorn): "Then and now"'s birth ring alone, centered (radius up to 62px, a 1px Hairline ring, bodies 2px Ink at 0.5, every body the reading leans on 3.6px Arc Light and named in italic 13px Arc Light by the same ring placement), captioned in meta caps 11px Ink 3, "the sky he was born under, as the reading drew on it" ("the sky he was born under" under 500px). The band lights the same bodies. Then, in the reading's own type (clamp 18 to 21px/1.58, Starlight Ink 0.88, 62ch), what wrote it and what it was told, and the tally; "Where his dates come from" in Label Caps Ink 2 over the date note (18px/1.55 Ink 2, the grade in meta caps Ink 3), which, reached from the grade, shows focus as a fact note's wash (Arc Light 0.06 fading by 80%), and any place note; "The prompt it was given", folded between two 1px Hairlines, its summary 18px Ink 2 behind a 7px drawn chevron that turns a quarter over 0.3s, the prompt in 15px/1.6 Ink 3, scrolling past 420px; his episode in 19px with two quiet links ("watch it on Saints & Sages or on YouTube"); and "Read your own birth moment", a quiet 19px link, never the Ember.

### Saints & Sages Motion

- **The skies arrive** oldest first: the first 250ms after the page hydrates, then one every 650ms. Each path draws across over 1.6s on the house ease (a dash offset over its own length), and its bodies, the Sun, its ring and word and the Moon's arc gather from fixed offsets (six, by body: up to 28px across and 18px up or down) over 1.4s, their opacity over 0.9s. An entry not yet arrived shows only its rule and words.
- **The constellation** draws along its arcs over 1s (fading in over 0.3s), its names after 0.4s (over 0.5s), and goes out in 0.25s, rewinding unseen; cited bodies change light over 0.6s.
- Reduced motion settles everything at once: the skies arrive drawn and the constellation appears and goes without transition. `?still` settles the arrival. A master's page moves as the reading book does: each figure gathers in 1.1s, the band glides, the old page turns to dust; none of it under reduced motion or `?still`.

### No-Script Reading

With no script a master's page gives way to his reading as plain text: a link back to Saints & Sages, his name, the title in Page Title, the born line with its grade in brackets, each section under a Page Heading, the prose in the reading's own type, and a short "About this reading" with his episode and "Read your own birth moment" as plain links.

## Do's and Don'ts

### Do:

- **Do** keep the whole page on the night palette (#03050b to #050507) with Starlight Ink text; let only the canvas sky turn blue by day.
- **Do** draw stars, planets, the Moon's phase and the arc where they really are for the visitor's time and place; the sky is computed, not illustrated.
- **Do** give text over the live sky a halo in the sky's current color, and part the arc and figures around it instead of adding a panel.
- **Do** use 1px hairlines (0.3 alpha ink) for rules, rings and borders, and Arc Light only to mark something the sky supplies.
- **Do** name anything on the sky as an italic name over an optional lowercase meta-caps line.
- **Do** write inputs as underlined words inside a sentence.
- **Do** set Ysabeau light at display sizes, its small caps lowercase and tracked for labels, and Han in the Song/Mincho serif.
- **Do** honor reduced motion and `?still`: render the sky once, skip the rewind, show the stardust mark already settled, stop the mist and thread pulses.
- **Do** draw every citation mark in SVG from its tradition's own chart (triangle, diamond, pillar, round point), never as a font character.
- **Do** draw what isn't known as what it honestly is: an unknown hour's Moon as the arc it crossed that day, an undated birth as a dotted line where its sky would be.

### Don't:

- **Don't** use Ember (#f2a65a) for anything but the primary action and the brand dot.
- **Don't** fill wheels or headings in gold, or scatter decorative stars that are not in the real sky.
- **Don't** put readings, events, forms or tradition sections in raised cards or panels; nothing sits above the ground color.
- **Don't** set text in Hairline (0.3 alpha); it is for lines only.
- **Don't** let the arc, meridian or a span run through a word.
- **Don't** add a second typeface for Latin text.
- **Don't** use Cool Starlight for anything but Human Design's design side.
- **Don't** put a fact note in a box or border; it opens as a wash fading from the left (Arc Light 0.06 to nothing at 80%).
- **Don't** put an Ember on the Saints & Sages pages; "Read your own birth moment" is a quiet link, so the pages never read as an ad for yuhd.
