# yuhd v1: overview design

- **Status:** draft for review
- **Date:** 2026-12-17
- **Scope:** the whole v1 product. It is the umbrella for five phase specs, each with its own spec, plan and build.

## 1. What yuhd is

yuhd reads a person's birth moment through three traditions at once: **Jyotish** (Vedic astrology), **Human Design** and **BaZi** (Four Pillars). It is fully open source (AGPL-3.0).

- **The charts are computed in the visitor's browser,** and their data stays there.
- **The AI reading is optional.** It runs through one of three paths:
  - copy the prompt into any AI chat;
  - use your own AI provider key;
  - a small number of free daily readings that yuhd pays for.
- **The site should feel alive.** We are stardust taking part in a cosmic drama, and the site should feel grand and warm at the same time.

**Audience.** Primary: people curious about themselves who are drawn to subtle-energy and astrological traditions. Secondary: developers and the open-source crowd, who arrive through GitHub and Hacker News.

**Success looks like this:**
- people find the readings meaningful, and the claims in them are specific and checkable;
- anyone can verify the math, so the charts are trusted;
- a strong Hacker News launch and steady GitHub interest.

## 2. Principles

1. **We claim precision, not physics.** We compute the real sky exactly and read it through old symbolic languages. We never claim planets physically act on people.
2. **Local-first, with honest data notes.** Each path states plainly where the data goes. "Nothing leaves your device" is said only where it is true.
3. **One prompt everywhere.** A single prompt builder produces the text for all three AI paths, byte for byte. What we send is what you can copy.
4. **Every claim cites the chart.** Readings tag the chart factor behind each claim. The tags are machine-checked and drive the UI.
5. **Conventions are explicit.** Ayanamsa, node, day-rollover rule and engine version are stated on every chart, recorded in every saved chart, and switchable for practitioners.
6. **Open by default.** Code is AGPL-3.0, written interpretation content is CC BY-SA 4.0, and fixes found in upstream libraries go back upstream.

## 3. Scope

| | Included |
|---|---|
| **v1** | Sky engine for the three systems, birth-time sensitivity, stated conventions; birth details with time-zone confirmation; chart pages with plain-language meanings (built in phase 3c, 2026-12-24); profiles on the device with export, import and "forget everything"; the reading menu, voice options and child mode; the shared prompt builder; three AI paths (copy, your own key with many providers, free Opus); every sentence linked to the sky, with fact-checking and paste-back; print keepsake; live-sky design |
| **v1.1** | "Where you belong": astrocartography with three-tradition geography, reached only by its question (`2026-12-25-yuhd-where-you-belong-design.md`; part 1 built 2026-12-25; part 2, places you've lived, `2026-12-25-yuhd-places-lived-design.md`, built 2026-12-25); the reference library (one public page per gate, nakshatra, day master and channel) |
| **Later** | Gallery of notable people who have passed away, read through the exact public pipeline; Pairs (two charts across three systems); your sigil share card; chart as sound; turning-points calendar export; "Ask the three"; engine on npm plus an MCP server; donations (sliding-scale); translations |
| **Not doing** | Accounts; storing charts or readings on our servers; readings framed as about another adult (profiles may hold anyone's birth details, and a reading for another adult's profile is written to that person as "you"); payments in v1; celebrity pages. Saints & Sages pages, readings of masters from the series who have died, written about them rather than to a visitor, are not celebrity pages; they are the one exception to readings framed as about another adult, and a visitor's own reading is still always written to "you". |

## 4. Architecture

```
Browser (static site on Cloudflare)
 ├─ Web Worker: sky engine (Swiss Ephemeris WASM + three system layers + sensitivity)
 ├─ IndexedDB: profiles, charts, readings (each with its follow-up thread)
 ├─ Prompt builder ─┬─ Copy path → clipboard / download → any AI chat
 │                  ├─ Own-key path → AI provider directly (browser → provider)
 │                  └─ Free path → yuhd Worker → Anthropic (Opus 5.5)
 └─ Reading renderer: parses citation tags, checks them, links them to the charts

yuhd Worker (same origin, Cloudflare Workers with static assets)
 ├─ Turnstile check → Durable Object (slots, per-email 30-day rule)
 ├─ Resend (sign-in codes, optional "email me my reading")
 └─ Anthropic Messages API (streaming)
```

**Hosting.** The site and the API run as one project on Cloudflare Workers with static assets.
- Static requests are free and unlimited.
- Custom headers come from `_headers`, which gives us a real Content Security Policy and long caching for the hashed engine files.
- yuhd.com DNS is already on Cloudflare.
- GitHub Actions deploys every merge to `main`, and the footer shows the live commit (AGPL §13 source link).

### 4.1 Sky engine (phase 1)

The engine is one package that runs in browsers and Node, with three layers on top of a shared position core.

**Position core.**
- Swiss Ephemeris compiled to WASM. Production uses our own pinned build of SE 2.10.04 with the DE441 `.se1` files. The evaluation used `swisseph-wasm`; we reproduced its 1.0.0 release byte for byte from source, and 1.1.0 fixed our report #9.
- The core exposes positions, houses, sidereal time, equation of time and time-scale conversion.
- It surfaces Swiss's return flags, so a silent fallback to the Moshier ephemeris becomes a visible warning.
- Input before 1972 is treated as UT1.
- All three systems read from this one core, so they can never disagree about where a body was.

**Jyotish layer.** Our own code, about 200 lines, on Swiss sidereal positions.
- **Conventions:** Lahiri ayanamsa, mean node, ascendant from sidereal `houses_ex`.
- **v1 output:**
  - nakshatra and pada;
  - D1 houses;
  - D9, plus vargottama;
  - D10 (optional);
  - dignities;
  - Vimshottari maha, antar and pratyantar dashas, measured from the true start of the dasha running at birth.
- The dasha model follows `@prisri/jyotish` (ISC, with attribution).

**Human Design layer.** Logic vendored from `natalengine` (MIT), behind a positions seam so it takes Swiss positions.
- **Conventions:** true node, matching Jovian Archive; design moment at 88° of solar arc.
- **Authority:** Ego Manifested and Ego Projected are reported separately.
- **Output:** type, authority, profile, definition, centers, channels, incarnation cross.

**BaZi layer.** `tyme4ts` (MIT), pinned, behind our clock adapter.
- **Clocks:**
  - Year, month and luck-pillar start (起运) use the birth instant in UTC+8, the library's solar-term clock.
  - Day and hour use true solar time.
- **Conventions:** the day rolls over at 23:00; luck pillars start by the Default "3 days = 1 year" rule.
- **Output:** pillars, hidden stems, ten gods, luck pillars, plus our own element balance, day-master strength and favorable element. Symbolic stars come later.
- Sex is asked with an explanation: it only sets the direction of the luck pillars. If it is skipped, luck pillars are omitted. They are never assumed.

**Birth-time sensitivity.** Each chart is recomputed across a time window. For each conclusion we find how far the birth time can move before that conclusion changes. Conclusions include:
- HD type, authority and profile;
- ascendant sign and Moon nakshatra;
- BaZi hour pillar and month pillar.

The result is shown in plain words, for example: "your HD type holds if your birth time is right within ±9 minutes."

**Unknown birth time.** The charts are still computed. Time-dependent fields are marked missing: ascendant and houses, hour pillar, and any HD conclusion that varies across the day.

**Chart envelope.** One versioned JSON shape per profile. It contains:
- inputs, as the confirmed UTC instant and place;
- the conventions used and the engine version;
- the three system outputs;
- sensitivity windows.

### 4.2 Birth details

- **Place search** uses GeoNames `cities15000` (CC BY 4.0), about 34k places and about 500 KB. It loads lazily when the visitor starts typing, and entries are disambiguated by region and country. If a village is missing, the visitor picks the nearest town.
- **Time zones:** each place's IANA zone comes from GeoNames, and the browser's time-zone database resolves historical offsets.
- **Edge cases:**
  - **Clocks falling back:** if the time happened twice that night, we ask which one.
  - **Births before standard time:** we use the birthplace's local mean time.
- **Confirmation:** we always show the result, for example "7:12 PM read as UTC−7 (PDT)".

### 4.3 The reading

- **Every reading has a core:** who you are, and where the three traditions agree and where they pull apart.
- **On top of the core, the visitor chooses:**
  - ticks from the menu below (at most 3 on every path: readings that cover many topics turn generic, and the prompt keeps one shape on all paths);
  - one question of their own;
  - a voice: gentle, straight talk or poetic.

| Tick | Question | Reads |
|---|---|---|
| Your gifts | What comes so naturally you don't count it? | HD defined channels · strongest planets, ascendant lord · day master, strongest element |
| The shadow | What pattern keeps tripping you, and what is its hidden gift? | HD not-self theme · Rahu/Ketu, 8th/12th · BaZi clashes |
| The masks | Who do you become around others, and why does it drain you? | HD open centers · Moon, 7th house · companion stars |
| Lineage | What did you inherit from your family line? | BaZi year/month pillars · 4th/9th houses |
| How you love | What do you need, offer, and who are you drawn to? | Venus, 7th, D9 · spouse palace · HD emotional wave |
| Calling | What work are you built for, and how should you do it? | HD type/strategy · 10th, D10 · output/officer stars |
| Money and flow | How do resources move through you, and where do they leak? | 2nd/11th · wealth element · HD Heart |
| Energy and rest | How does your energy work, and what burns you out? | HD Sacral/definition · element balance (energy framing, never medical) |
| How you decide | How are you built to choose well? | HD authority · Moon/Mercury · day-master strength |
| This chapter | Why does now feel like this, and what is this season for? | current maha/antardasha · current luck pillar · annual pillar |
| The year ahead | What opens in the next 12 months, and what asks for care? | upcoming dasha changes · next annual pillar · transits |
| Turning points | Which big shifts are behind you, and which are ahead? | dasha and luck-pillar changes · Saturn returns, Uranus opposition |
| Purpose | What does your life seem oriented toward? | HD incarnation cross · Rahu/Ketu axis · favorable element |
| Where you belong | Where on Earth does your chart come alive? (v1.1) | the seven strong lines of the birth sky over the Earth, the rising sign at each place named, BaZi's direction |

**Child mode** applies from age alone: a person under 16 on the prompt's date. It is typically a parent reading for their child; the site never asks whose chart it is.
- The reading speaks to the parent: "understanding your child".
- Ticks about love and money are replaced by "how they learn", "what they need from you" and "how they rest".

**Topics the reading never covers:** lifespan or death timing, medical claims or diagnosis, pregnancy or fertility predictions, investment advice. If a message reads like a crisis, the reply responds with care and points to support resources. These rules live in the shared prompt, so they apply on every path.

**Citations.**
- The prompt requires inline tags in one fixed form, for example `⟦hd:gate:34.2⟧` or `⟦jy:moon:nakshatra:ashlesha⟧`.
- The renderer checks every tag against the chart's closed set of IDs. Unknown tags are flagged visibly.
- Valid tags become interactive: tapping a claim lights up its placement on the chart.
- **Paste-back:** a reading produced elsewhere can be pasted into yuhd to be checked and linked, entirely on the device.
- This proves that cited placements exist. It does not prove the interpretation is right.

**The prompt.**
- **It contains:** the computed charts as labeled structured text, conventions, today's date, the dated current periods, the ticks, the voice, the question and the safety rules.
- **It tells the model:** never recalculate the chart.
- **It leaves out:** the exact birth date, time and place, because timing arrives already computed. It includes age in years, which child mode and life-stage context need.
- **Size:** about 5–8K tokens.

### 4.4 The three AI paths

1. **Copy the prompt.**
   - **Data note:** nothing leaves the device until you paste it.
   - **Main action:** "Copy prompt", followed by buttons that open ChatGPT, Claude or Gemini in a new tab.
   - **Also available:** "Download", a `.zip` of the prompt as `prompt.md` and the three charts as `.png` (the bodygraph, the Jyotish D1 in the visitor's chosen style, and the four pillars), drawn from the chart page's own figures with their fonts.
   - The text carries the full chart, so images are optional extras for people.
2. **Your own key.**
   - **Data note:** the browser talks straight to the provider; our server never sees the key or the chart.
   - **Two adapters:** Anthropic Messages, and an OpenAI-compatible adapter.
   - **Presets:** Anthropic, OpenAI, OpenRouter, DeepSeek, Gemini, Mistral, Groq, xAI, plus local Ollama and LM Studio. All 8 hosted providers allowed browser calls when checked on 2026-12-17, and again on 2026-12-22 (Anthropic only with its opt-in header; xAI's documents now use `api.grok.com`). Safari can't reach a local server from the site.
   - **"Connect OpenRouter"** uses OAuth PKCE (no key copying) with a pre-filled spending cap.
   - **Models** are listed from the provider. A curated "recommended" list lives in a repo file.
   - **Keys** are held in memory by default. "Remember on this device" is opt-in, with a warning.
   - **Follow-ups** are unlimited, on the reading's last page, "Your questions".
   - **Built** in phase 3b Part 2 (plans 2a to 2c, 2026-12-23): the reading streams into the book with Stop, a reading stopped early can be kept and is marked so, and each provider is checked with one real reading before it ships (`docs/superpowers/checklists/2026-12-23-readings-own-key.md`).
3. **Free reading** (changed by the free-reading spec, `2026-12-23-yuhd-free-reading-design.md`, which governs).
   - **Data note:** the chart passes through our Worker to Anthropic or OpenAI, which writes the reading under its API terms, and is not stored. The Worker keeps a hashed email and a date for 30 days, a hashed internet address for the day, and a hash of the chart for 7 days.
   - **Release schedule:** 8 readings a day across two server keys, one Anthropic and one OpenAI, alternating; one slot every three hours from 00:00 UTC, each open until taken that day. Up to 3 follow-ups each, for 7 days. One free reading per email per 30 days. Disposable email domains are blocked.
   - **Sign-in:** a sign-in code goes out only after the Turnstile check passes and only when a slot is open, and holds that slot for 10 minutes. Otherwise the page shows the next opening time, which protects the Resend free tier. Whether an address has had its free reading is told only to that address, by email.
   - **Model:** Claude Opus 5.5, streaming, with server-side refusal fallbacks, its effort set by the evals; the OpenAI model is the one the evals choose. The Worker builds every prompt, so the keys can only ever write a yuhd reading.
   - **Follow-ups** are counted by a signed token. The browser re-sends the context, so the server stores no reading.
   - **"Email me my reading"** is left out: the reading is kept on the device and can be printed or copied.
   - **Who can change limits:** only the operator can change the limits, through Worker configuration. A monthly spend cap in each provider's console backs them up.

**Content Security Policy.** `connect-src` allows only:
- the site's own origin;
- the preset providers;
- `localhost`, for local models.

Adding a provider means a pull request. Arbitrary custom endpoints are not allowed, because they would void the guarantee.

### 4.5 Storage

- **IndexedDB:** profiles, each holding birth data, the chart envelope, and readings tagged with the path and model that wrote them, each reading keeping its own follow-up thread.
- **`.yuhd` export and import:** a versioned JSON file.
- **"Forget everything":** wipes all storage and any stored keys.
- **Guarding against Safari's 7-day storage eviction:**
  - request `navigator.storage.persist()`;
  - make the site installable as a PWA;
  - right after a reading, prompt the visitor to download it, print it or email it to themselves.
- Analytics: Umami page views only (no query, hash or Do Not Track visitors), stated in the site's data note

### 4.6 Content

- **Plain-language meanings** for every placement the chart page shows, written in our own voice: written by Claude in the working session, with no API calls, and read and approved by the maintainer family by family (phase 3c, `2026-12-24-yuhd-meanings-3c-design.md`). We never adapt copyrighted texts (Jovian Archive, the Rave I'Ching). Licensed CC BY-SA 4.0.
   - **Built** in phase 3c (plan `2026-12-24-yuhd-meanings-3c.md`, 2026-12-24): all 537 meanings in 24 families, each family read and approved by the maintainer, load after the chart page itself, so a chart never waits for them.
- **v1 coverage** is what the chart page needs. The set grows into the v1.1 reference library.
- **Print keepsake:** a print stylesheet, so the browser can save the reading as a PDF.

## 5. Design direction (the brief for Impeccable)

**Feeling.** Alive. We are part of a cosmic drama, specks of stardust, so the site should be grand. It should also be warm and inviting: a place you want to stay, not a cold sci-fi console. Neo-futuristic, unapologetically mystical, and exact.

**Signature moments to explore:**
- **The sky at your birth.** After birth details are confirmed, the real star field over the birthplace rewinds to the moment of birth and settles: "this was the sky when you arrived". Grand and personal at once.
- **The living sky.** The background shows where the planets are right now, moving, with the visitor's natal chart laid over it.
- **Stardust.** Particles that gather into a person's sigil (the sigil itself comes later).
- **The ゆ mark.** A mark drawn as an orbit around an axis, which doubles as a meridian line. Still open: ゆ, 宇 ("cosmos") or 結 ("to bind"). In Japan, ゆ on its own reads as "hot bath" (onsen curtains); decide with real variants.
- **Small aliveness.** Slow breathing rhythms, and a cursor that bends the starfield like a gravity lens. That is poetic, not a physics claim.

**Constraints.**
- Mobile-first: it must run smoothly on mid-range phones.
- `prefers-reduced-motion` gets a calm, static equivalent.
- Accessible contrast and full keyboard use.
- Battery-aware animation: pause when the page is hidden.
- The engine and visuals load lazily, and text stays readable before WebGL arrives.

**Anti-reference.** The previous yuhd look (the composed letter, cinnabar) is retired. Do not carry it forward.

## 6. Verification

- **Engine golden tests** come from independent references, never from the previous engine:
  - **Human Design:** Jovian Archive charts.
  - **Jyotish:** PyJHora, with explicit method settings.
  - **BaZi:** published consensus charts, plus DE441 solar-term instants.
  - **Positions:** JPL DE440/DE441.
  - **Boundaries:** cases at nakshatra, pada, navamsa, gate, line, solar-term and 23:00 edges.
  - The tests run in Node and in a headless browser in CI.
- **Reading evals.** A fixed set of diverse charts, checked for:
  - citation validity rate;
  - adherence to the chosen ticks and voice;
  - safety-rule compliance;
  - specificity (no generic statements);
  - cost per reading.
- **Budgets:**
  - engine at most about 2.5 MB gzipped, loaded lazily;
  - first chart within 1 s of the engine loading on a mid-range phone;
  - Lighthouse checks on the main pages.

## 7. Phases

Each phase gets its own spec, then a plan, then a build.

1. **Sky engine:** §4.1, with the golden suite.
2. **Design:** Impeccable `init` to write PRODUCT.md, then a new visual world, the logo and the live sky. Runs in parallel with phase 1.
3. **The site,** split into 3a (site, charts, profiles and the yuhd.com cutover), 3b (readings: prompt builder, copy and own-key paths, citations, paste-back, keepsake) and 3c (meanings)
4. **Free reading service:** the Worker in §4.4 path 3.
5. **Launch:** Hacker News (the domain cutover and the old stack's retirement moved to 3a)

## 8. Licenses and attribution

| Component | License | Note |
|---|---|---|
| Swiss Ephemeris (Astrodienst) | AGPL-3.0 | Astrodienst forbids using the authors' names in promotion |
| natalengine logic | MIT | vendored, with notice |
| tyme4ts | MIT | pinned dependency |
| @prisri/jyotish dasha model | ISC | model followed, with attribution |
| GeoNames cities15000 | CC BY 4.0 | attribution on the site |
| disposable-email-domains | CC0 | blocklist |

**Upstream reports filed during evaluation** (2026-12-17):
- tyme4ts [#46](https://github.com/6tail/tyme4ts/issues/46)
- natalengine [#19](https://github.com/Unforced-Dev/natalengine/issues/19)
- swisseph-wasm [#9](https://github.com/prolaxu/swisseph-wasm/issues/9) (fixed in 1.1.0; upstream then pinned emsdk 6.0.3 and made CI fail on WASM drift, #12)
- astrology [#2](https://github.com/adarshsrii/astrology/issues/2), [#3](https://github.com/adarshsrii/astrology/issues/3)
- jyotish [#2](https://github.com/prisriorg/jyotish/issues/2), [#3](https://github.com/prisriorg/jyotish/issues/3)
- openastrology-library [#1](https://github.com/nikolamilenkovic/openastrology-library/issues/1), [#2](https://github.com/nikolamilenkovic/openastrology-library/issues/2)

## 9. Open questions

1. Which "yu" is the mark: ゆ, 宇 or 結? Decided in phase 2.
2. Vimshottari year length: 365.25, 365.2425 or a sidereal year. Decided in phase 1; it moves dates by at most about 2 days over 120 years, and the choice is stated on the chart.
3. Repository layout (for example `packages/engine`, `apps/web`, `workers/api`). Decided in phase 1.
4. Free-path effort level and output length. Tuned with the reading evals in phase 4.
