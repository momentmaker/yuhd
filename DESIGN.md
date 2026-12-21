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
  han:
    fontFamily: "Noto Serif SC Variable, Songti SC, Hiragino Mincho ProN, serif"
    fontSize: "clamp(40px, 4.6vw, 64px)"
    fontWeight: 500
    lineHeight: 1.08
rounded:
  pillar: "4px"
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
---

# Design System: yuhd

## Overview

**Creative North Star: "The Dark-Sky Site"**

yuhd is a field at night, far from town. The page is the real sky over the visitor at this moment, computed in the browser: deep blue-black from the zenith down to a horizon glow tinted by the season, the Milky Way and bright stars at their true positions and in their true colors, planets steady, the Moon textured and at its true phase with earthshine on its dark side. Four painted ridges close the sky, stepping from hazy blue to near black, with a treeline, a few roofs and a far town's lit windows, all under a fine grain. In daylight the sky is honestly blue and the stars are gone until the visitor lifts the daylight away. Everything below the hills is ground: the place where three traditions read what is above.

Light is information, never decoration. The one warm arc across the sky is the Sun's path, named in two lines ("the Sun's path" over its three scales) and carrying three tick scales (27 nakshatras, 64 gates, 24 solar terms); where a body sits, its mansion, gate and term light as thin measured spans on those scales. Hovering a reading shows how that tradition draws the same sky: junction stars, the Han lunar mansions, or gate numbers. The meridian comes down through the hills as the needle of a ruler of moments, and hairline threads run from each reading to the needle's base, so every sentence visibly points to the sky, and the time, it came from. A submitted birth moment rewinds the sky, then gathers stardust into the visitor's mark, and a kept sky returns as dashed rings on today's arc. The page rejects the category default: a gold zodiac wheel on a decorative starfield promising a cosmic blueprint.

The chart page (`/chart`) opens under the sky at the visitor's birth, drawn from the engine's positions in the same language: the selected body (the Sun at first) is ringed and breathing, and three short readings of it, one per tradition, are threaded up to it from under the hills. Below, the three charts are drawn as light, each beside its facts list, and selecting any body lights it in the sky, in all three charts and in their facts at once.

Motion is the sky's own: the sky fades in, the meridian grows, the arc traces, planets ignite along it, figures appear, the mist drifts and the arc breathes. Time can be moved by hand, along the ruler. With reduced motion (or `?still`) the sky renders once, settled.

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
- **Error** (#ffc9a0): form error text.

### Painted materials (canvas only)

Ridges, far to near: top rgb(50 58 86) to rgb(34 39 60); rgb(30 34 51) to rgb(21 23 35); rgb(16 17 26) to rgb(11 12 18); rgb(7 7 10) to rgb(5 5 7). Trees and roofs take their ridge's top value. Town windows rgb(255 207 143 / 0.92); the town glow is the season tint, eight anchors around the year (spring green, summer amber, autumn rust, winter blue). Moon disc #fbf6e8 to #c7bea9 with soft grey maria; its night side rgb(10 14 28 / 0.86).

### Named Rules

**The One Ember Rule.** Ember appears only on the primary action and the brand dot. If a second thing on screen is ember, one of them is wrong.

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
- **Sentence** (330, 24px, 1.85): the birth sentence; 21px under 1100px.
- **Lead / Now** (italic, 18 to 21px): hero prose, "Now read yours." (34px italic 380), each tradition's "Right now..." line (21px), the for-you line (20px).
- **Reading** (380, 18 to 21px, 1.38, pretty wrap): the three readings under the hills. Event text is 21px Starlight Ink.
- **Body** (380, 19px, 1.5; 18px under 860px; measure 56 to 58ch).
- **Sky Name** (italic 400, 20px for planet tags; 17px for the arc's name and the Sun mark; 15px for stars and meteors; 14px for lore and ghost names): every name placed on the sky.
- **Label Caps** (600, 15px, 0.16em): tradition names over readings, with the subtitle at 460 in Ink 3.
- **Meta Caps** (520, 13 to 16px, 0.1 to 0.3em): sky-tag sublines, the arc's scale line, compass points, event dates, the ruler's readout and day labels (11px), wheel centers, pillar column names.
- **Wheel Labels** (12.5px, Ink 3): segment names and gate numbers. Under 860px only the lit label shows, at 22px.

**The Italic Is Voice Rule.** Italic carries what speaks to the visitor now: the lead, the invitation, the sentence values, the control labels, the "Right now" lines, the for-you line, names in the sky. Roman carries explanation.

**The One Sky Tag Rule.** Anything named on the sky is an italic name, optionally over a lowercase meta-caps line; no other label shape is placed on the canvas.

## Layout

Full-bleed. Horizontal padding is the gutter (clamp 20 to 64px) at every width. The horizon is set from the viewport (64% of its height, clamped 520 to 760px, so the three readings' headings sit above the fold on a 1440×900 desktop; 70%, 540 to 640px under 860px) and the stage is the horizon plus 58px; the sky fills it, the hills overlap it, compass points sit just under it, and the three readings sit in a three-column grid on the ground below (gap clamp 28 to 56px). The hero headline sits top left (max 620px) with the prose under it and, by day, "Daylight hides the stars. Lift it". The ruler of moments opens the ground, full width between the gutters, before the three readings. The sentence form floats top right (400px; 340px under 1100px).

"Coming up in the sky" follows the hero (top padding clamp 72 to 120px) as an auto-fill grid of events (300px minimum, gap 22px by clamp 28 to 56px). Tradition sections are two equal columns (gap clamp 32 to 96px) alternating figure side, separated by clamp 72 to 128px; sections open with clamp 80 to 168px of night. Principles run in three columns.

Breakpoints: 1100px narrows the form; 860px stacks everything into one column, hides nav except Source, moves the form below the readings, centers the ruler's needle and drops the threads, moves the daylight words right after the ruler, shows the ember jump link in the hero and shows only lit wheel labels. Coarse pointers get the "Drag the sky to look around" hint.

## Elevation & Depth

Depth comes from the sky, not from surfaces. No surface sits above the ground color. Layering is atmospheric: canvas sky, drifting mist (two faint lavender radials), the painted hills canvas with its grain, an SVG grain at 0.4 soft-light, then labels and text, with threads over all.

**Shadow Vocabulary**

- **Night halo** (`0 0 28px var(--night-0), 0 0 64px var(--night-0)` on the headline; 18/40px on lead prose; 24/50px on the form; 16px on controls and the sigil caption; 10px on lore): text over the sky carries a halo of the sky's own darkness.
- **Day halo** (`0 0 14px rgb(10 28 58 / 0.9), 0 0 30px rgb(10 28 58 / 0.7)`): the same halo in the daytime sky's blue, on labels, lead, form and caption once daylight passes 0.45.
- **Ember glow** (`0 8px 24px -10px rgb(242 166 90 / 0.6)`, hover `0 12px 30px -10px` at 0.75): under the ember pill.
- **Lit pillar glow** (`0 0 28px -8px rgb(255 226 180 / 0.45)`): the BaZi month pillar while the Sun is selected; with the ember glow, the only box shadows.

**The Darkness Halo Rule.** Text that sits on the live sky gets a halo of the sky's current color, never a box, scrim or panel behind it.

**The Sky Parts Rule.** The arc, its ticks and spans, and the meridian feather away behind text: softly (half strength, 12px blur) behind lines of prose and control rows, fully behind sky labels and the sigil caption. The birth mark draws on its own layer and parts fully around every text line, control and label. On the chart page every parting is full, around each word over the sky, and the threads part the same way around those words and the chart's words below the sky (Birth Sky, Chart Threads). Lines never run through a word.

## Shapes

Lines, not containers. Readings, events, "Right now" lines and the footer are opened by a 1px top hairline; wheels are concentric 1px rings with radial ticks; threads are 1px curves ending in small arc-light dots; spans are 1.4 to 2px strokes along the arc's scales, parting around bodies. Dashes mean "not this sky": kept-chart rings (2/2.5) and the BaZi mansion links (2/4). The mark is ゆ drawn with the sky's lines (`docs/design/logo-yu`): a stem on the east, the Sun's day as a loop rising from it, the meridian through the loop, and the Sun in Ember at noon where the two cross, every stroke one round-capped weight; at favicon size it drops ゆ's tail and foot sweep. On the home page it writes itself as ゆ is written, in about 1.6s: the stem into the loop and out to the tail (0.82s), the meridian down to its foot (0.38s), then the Sun lights (0.32s). Other pages, reduced motion and `?still` show it whole. The birth sigil keeps the earlier mark's geometry, an orbit tilted -18° around an upright axis. The only closed shapes are the four BaZi pillars (1px hairline, 4px radius) and the ember pill (fully round). Inputs have no box at all: a 1px bottom rule, radius 0.

## Components

### Ember Pill (primary action)

Warm, round, the only filled thing on the page. Ember with Ember Ink text, 24px weight 520, padding 11px 26px 13px, fully round, a 20px SVG arrow (1.8 stroke) after the label. Hover lifts 1px, turns Ember Hover and deepens the glow; active presses 1px down; disabled drops to 0.55 opacity with a progress cursor. Motion 0.25s on the house ease. Under 860px the same treatment at 18px (padding 8px 18px 9px) is the jump link to the form.

### Quiet Link

Inherited color, 1px underline in Hairline at 0.22em offset; hover turns the underline Arc Light. "Back to tonight", "Back to now" (or "Back to your arrival") and "Forget it" are buttons styled the same way in Ink 2, and "Your profiles" is a quiet link.

### Sentence Form

The birth moment is written as one sentence ("I was born on __ at __ in __") at Sentence size in Ink 2. Each input is the value itself: italic 420 Starlight Ink, transparent, a 1px Ink 3 bottom rule, Arc Light caret. Hover strengthens the rule to Ink 2; focus turns it Arc Light with a faint arc wash (0.06). Native picker icons are hidden. Below it: the time mode (exact, roughly or "I don't know"), the actions row (gap 18px), the kept row ("Kept on this device." with "Your profiles" and "Forget it", 16px Ink 3), a privacy line in italic Ink 3, and the error line in Error.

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

After the rewind, stardust (560 points; 320 under 700px wide) gathers over 2600ms into the visitor's mark: the orbit, its axis, and the seven birth bodies placed on the orbit by longitude and joined in zodiac order. An italic 15px Ink 2 caption sits under it, centered, max 300px, placed before the sky tags so they find room around it. Settled stardust fades fully wherever it lies under text or a control. Moving the ruler away from the birth clears the mark; coming back gathers it again.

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

When a chart figure first comes a fifth into view, it gathers from the birth mark's stardust: up to 560 grains (320 under 700px) start scattered inside the figure's own box, already more than half as bright as they will arrive, and drift on the birth mark's arcing paths onto the figure's lines (and the BaZi pillars' boxes), the figure fading in as they settle and the grains fading out as it does, so none is left on the finished figure. The whole gathering takes 1.5s, first grain to finished figure; the home page's birth mark keeps its 2600ms pace. A thread from a figure still gathering waits at opacity 0 until the figure has formed, then fades in over 0.28s, and a pulse sets out only once its thread has faded in. Reduced motion or `?still` show the figure at once.

### Engine Failure

When the engine cannot start: a Headline-weight title (300, clamp 32 to 48px), one plain sentence of what happened and that the birth details are kept, and the page's only Ember pill (the site's own `.go`), "Try again". When only "Right now" cannot be worked out, the now strip holds the same state; the two never show at once.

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

### Don't:

- **Don't** use Ember (#f2a65a) for anything but the primary action and the brand dot.
- **Don't** fill wheels or headings in gold, or scatter decorative stars that are not in the real sky.
- **Don't** put readings, events, forms or tradition sections in raised cards or panels; nothing sits above the ground color.
- **Don't** set text in Hairline (0.3 alpha); it is for lines only.
- **Don't** let the arc, meridian or a span run through a word.
- **Don't** add a second typeface for Latin text.
- **Don't** use Cool Starlight for anything but Human Design's design side.
