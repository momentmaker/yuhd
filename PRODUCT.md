# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Astro. The site builds to static output served by Cloudflare Workers with static assets, in one project with the yuhd API Worker. The sky engine runs in a Web Worker and loads lazily. The repository layout is decided in the phase 1 sky-engine spec.

## Users

- **Primary:** people curious about themselves who are drawn to subtle-energy and astrological traditions. They arrive mostly on phones. Their job is to understand who they are and why this season of life feels the way it does, through their birth moment.
- **Parents** reading for a child under 16 (child mode, from the child's age alone). The reading speaks to the parent.
- **Practitioners** who need the conventions stated and switchable (ayanamsa, node, day rollover).
- **Secondary:** developers and the open-source crowd, arriving through GitHub and Hacker News. Their job is to check the math, read the code and judge whether to trust it.

## Product Purpose

yuhd reads a person's birth moment through three traditions at once: Jyotish (Vedic astrology), Human Design and BaZi (Four Pillars). The charts are computed in the visitor's browser and their data stays there, unless the visitor asks for a free reading: then the chart passes through yuhd's server to write it, and isn't kept. The AI reading is optional and runs through one of three paths: copy the prompt into any AI chat, use your own AI provider key, or one of a few free daily readings that yuhd pays for.

Success means:

- people find the readings meaningful, and the claims in them are specific and checkable;
- anyone can verify the math, so the charts are trusted;
- a strong Hacker News launch and steady GitHub interest.

## Positioning

- Three traditions computed from one shared position core, so they can never disagree about where a body was, and read side by side for where they agree and where they pull apart.
- Fully open source (AGPL-3.0), with charts computed on the visitor's device and engine golden tests drawn from independent references.
- Every sentence of a reading cites the chart factor behind it. Citations are machine-checked against the chart, and a reading written elsewhere can be pasted back to be checked on the device.
- Conventions and birth-time sensitivity are stated on every chart, for example "your HD type holds if your birth time is right within ±9 minutes."

## Operating Context

- Visitors enter birth details on a phone, confirm the time zone reading, and see three charts with plain-language meanings.
- They take the prompt to ChatGPT, Claude or Gemini (or download it with the three charts' images), connect their own provider (including local models), or claim a free reading by email sign-in code.
- Readings are kept on the device in profiles, exported as `.yuhd` files, printed to PDF as a keepsake, or emailed to themselves on request.
- Developers read the specs and source on GitHub and run the golden tests.

## Capabilities and Constraints

**v1:** sky engine for the three systems with birth-time sensitivity and stated conventions; birth details with time-zone confirmation; chart pages with plain-language meanings (built, 2026-12-24); profiles on the device with export, import and "forget everything"; the reading menu, voice options and child mode; one shared prompt builder; three AI paths; citations with fact-checking and paste-back; print keepsake; live-sky design.

**v1.1:** "Where you belong", a birth sky's seven strong lines over the Earth, reached only by its question on the reading menu or by asking about a place (built, 2026-12-25), and the places you've lived held against those lines and the chapters of your life (built, 2026-12-25); the public reference library (one page per gate, nakshatra, day master and channel).

**Not doing:** accounts; storing charts or readings on our servers; readings framed as about another adult (profiles may hold anyone's birth details, and a reading for another adult's profile is written to that person as "you"); payments in v1; celebrity pages. Saints & Sages pages, readings of masters from the series who have died, written about them rather than to a visitor, are not celebrity pages; they are the one exception to readings framed as about another adult, and a visitor's own reading is still always written to "you".

**Constraints:**

- Each AI path states plainly where data goes. "Nothing leaves your device" is said only where it is true.
- The Content Security Policy allows only the site's origin, the Umami analytics origin, the preset AI providers and `localhost`. Adding a provider takes a pull request.
- A reading about a place describes what the traditions say there. It never recommends moving, staying or avoiding, never ranks places, and says nothing of their safety, politics, health, cost or people. It is left out of child mode.
- Readings never cover lifespan or death timing, medical claims, pregnancy or fertility predictions, or investment advice. Crisis-like messages get care and support resources.
- Engine at most about 2.5 MB gzipped, loaded lazily; first chart within 1 s of the engine loading on a mid-range phone.
- Mobile-first and smooth on mid-range phones; animation pauses when the page is hidden; text stays readable before WebGL arrives.
- English only in v1, in American spelling. Translations come later.
- Page views are counted with Umami, without cookies; nothing else tracks.

**Terminology:** _chart envelope_ (the versioned chart JSON), _conventions_, _sensitivity window_, _ticks_ (reading menu choices, at most 3), _voice_ (gentle, straight talk, poetic), _the three paths_ (copy, your own key, free reading), _follow-ups_ (a reading's questions and answers, on its last page "Your questions"), _stopped early_ (a reading kept before its end), _strong line_ (where on Earth a planet stood at its strongest at a birth), _citation tags_ such as `⟦hd:gate:34.2⟧`, _paste-back_, _keepsake_, _profile_.

**Undecided:** which "yu" glyph is the mark (ゆ, 宇 or 結; phase 2); Vimshottari year length and repository layout (phase 1); free-path effort level (phase 4: the evals set it before free readings are switched on).

## Brand Commitments

- **Name:** always lowercase "yuhd". Its meaning is told through the chosen "yu" glyph of the mark.
- **Mark:** drawn as an orbit around an axis that doubles as a meridian line. The glyph is open; on its own, ゆ reads in Japan as "hot bath" (onsen curtains), so the choice is made with real variants.
- **Voice of the site's own words:** plain and warm. Short sentences, everyday words, second person. The wonder comes from the real sky facts, not from adjectives. Claims precision, never physics: we compute the real sky exactly and read it through old symbolic languages, and never say planets physically act on people.
- **Design brief:** section 5 of `docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md`.
- **Anti-reference:** the previous yuhd look (the composed letter, cinnabar) is retired and is not carried forward.
- **Social accounts:** none. The previous yuhd social and newsletter accounts are not carried into the rebuild.

## Evidence on Hand

- The approved v1 overview spec: `docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md`.
- Engine verification from 2026-12-17: library choices checked against a 245-chart set and independent references (Jovian Archive charts, PyJHora, JPL DE440s); the Human Design logic reproduces Jovian Archive charts 104 of 104. The working files live in `research-local/`, which is kept out of git.
- Upstream reports filed during that evaluation, listed in section 8 of the overview spec.
- **Absent, do not fabricate:** testimonials, user counts, reading samples from past customers, press, and launch metrics. Past customer data is deleted at cutover and is never used.

## Product Principles

1. **Precision, not physics.** Compute the real sky exactly; read it through symbolic languages; never claim a physical influence.
2. **Local-first, with honest data notes.** The charts stay on the device, and one prompt builder produces the same text for every AI path, so what we send is what you can copy.
3. **Every claim cites the chart.** Citation tags are machine-checked and drive the interface.
4. **Conventions are explicit.** Ayanamsa, node, day rollover and engine version are stated on every chart and switchable for practitioners.
5. **Open by default.** Code is AGPL-3.0, written interpretation content is CC BY-SA 4.0 (the chart meanings among it: yuhd's own words, each read by the maintainer before it ships), and fixes found upstream go back upstream.

## Accessibility & Inclusion

- Accessible contrast and full keyboard use. No standard is named yet; WCAG 2.2 AA is the working assumption.
- `prefers-reduced-motion` gets a calm, static equivalent of every animated moment.
- Text is readable before the engine and WebGL load.
- Mid-range phones are the reference device.
- Child mode keeps the reading addressed to the parent.
