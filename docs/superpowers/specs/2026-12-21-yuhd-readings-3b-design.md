# yuhd phase 3b: readings

- **Status:** draft for review
- **Date:** 2026-12-21
- **Parent:** `docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md` (phase 3; §4.3, §4.4 paths 1 and 2, the readings in §4.5, the keepsake in §4.6, the reading evals in §6)
- **Builds on:** phase 3a (`2026-12-18-yuhd-site-3a-design.md`): `/chart`, profiles in IndexedDB, `.yuhd` files, the engine client store; and the engine's citation IDs (`@yuhd/engine/ids`)

## 1. Scope

3b is one spec built in two parts. Each part merges to `main` and goes live when it is done.

| | What |
|---|---|
| **Part 1** | the reading menu and child mode, the shared prompt builder, the copy path, citation checking, paste-back, the reading page, storage, the keepsake, the eval script |
| **Part 2** | the own-key path: two adapters, the provider presets, keys, the OpenRouter sign-in, streaming, follow-ups |

**Not in 3b:** the free reading service and "email me my reading" (phase 4); the plain-language meanings (3c, which gets its own short spec after this one); "Where you belong" (v1.1); translations.

### 1.1 Decisions taken with the maintainer (2026-12-21)

1. One spec, two parts (above).
2. **Whose chart:** age alone decides. A person under 16 on the prompt's date gets child mode, written for a parent. Everyone else's reading is written to "you", whoever holds the profile. The site never asks whose chart it is.
3. The reading lives on its own page, `/reading`.
4. Reading evals are a script the maintainer runs by hand (§8.1).
5. Chart images come only in the copy path's download.
6. The reading code lives in `apps/web/src/lib/reading/`. The prompt builder draws on the chart page's own fact and now-strip view models, so a reading and the page use the same words and IDs. Phase 4's free reading service runs in the site's own Worker (`apps/web/worker`) and imports the same module, so the free path sends the same bytes. (Chosen 2026-12-21 over a separate `packages/reading`, which would have meant moving 3a's chart text modules into it.)
7. At most 3 ticks on every path.

### 1.2 Changes to the overview spec

- **Ticks:** at most 3 on every path, not only the free one. Readings that cover many topics turn generic, and the prompt keeps one shape on all paths.
- **Child mode** starts from age alone (under 16). The overview's "Not doing" row ("readings framed as about another adult") holds because no reading is framed as about someone: a reading for another adult's profile is written to that person as "you".
- **Chart images:** "Copy chart image" and the single text-and-image paste test are dropped. The download carries the images.
- **Follow-up threads** are kept inside each reading, not in a store of their own.

PRODUCT.md and the overview are updated to match when Part 1's plan starts.

## 2. Architecture

### 2.1 Pages

| Path | What changes |
|---|---|
| `/reading#<profile-id>` | New. The menu, the paths, past readings and the reading view (§3). The profile ID sits in the fragment, which browsers never send to a server. |
| `/chart#<profile-id>` | Gains a "Reading" link in its navigation, and a second fragment part that names a placement to light (§3.5). |

`/reading` is a static Astro page with a Svelte 5 island (`client:only="svelte"`), like `/chart`. It starts the engine lazily through the existing engine client store, because timing as of today, and the ID set, need it. The service worker caches it like the other pages. It is not in the sitemap.

### 2.2 Code layout

- **`apps/web/src/lib/reading/`:** plain TypeScript with no DOM, unit-tested in Vitest's node project. It imports values only from `@yuhd/engine/ids` and the chart view models in `lib/chart/` (`facts.ts`, `now.ts`, `names.ts`), and only types from `@yuhd/engine`, so it loads no WASM.
  - the menu: ticks, voices, child-mode swaps, the limits;
  - `buildPrompt` and `PROMPT_VERSION` (§4);
  - the citation check (§5.1);
  - the Markdown reader (§5.2);
  - the storage of readings, the `.zip` writer, and in Part 2 the adapters, presets and keys.
- **`apps/web/scripts/`:** the eval script and its fixtures (§8.1), run with Node like the chart fixtures script.
- **`apps/web/src/components/reading/`:** the page's Svelte components. They draw the Markdown reader's tree and never insert HTML.

### 2.3 Data flow

1. `/reading` loads the profile and starts the engine, which computes timing as of today.
2. The visitor picks ticks, a voice and an optional question.
3. `buildPrompt(envelope, timing, request, today)` returns the prompt.
4. **Copy path:** copying saves the request as *waiting*, with the prompt and the ID set. A reading pasted back is checked against that ID set and saved as *kept*.
5. **Own-key path (Part 2):** the same prompt goes to the provider; the streamed reply is checked as it arrives and saved as *kept*.

## 3. The reading page

### 3.1 Past readings

This profile's kept readings, newest first, each with its date, its ticks, and the path and model that wrote it. Opening one shows it (§3.5).

### 3.2 The menu

- **The core**, always included and stated in one line: "Every reading begins with who you are, and where the three traditions agree and pull apart."
- **Ticks:** 0 to 3 of the 13 v1 ticks in the overview's table (§4.3), without "Where you belong" (v1.1).
- **One question of your own,** optional, at most 500 characters.
- **Voice:** gentle (the default), straight talk or poetic.
- **Child mode** applies when the person's age in whole years, on the date of the prompt, from the local birth date, is under 16:
  - the menu says the reading is written for a parent: "understanding your child";
  - each tick's question is worded about "them";
  - three ticks change:

| Instead of | Child mode has | Question | Reads |
|---|---|---|---|
| How you love | How they learn | How do they take things in, and what helps it stick? | HD profile lines, Ajna and Head · Mercury, 4th and 5th houses · resource stars (the ten gods of the resource element) |
| Money and flow | What they need from you | What helps them feel safe and seen? | HD authority and open centers · Moon, 4th house · month pillar (the parents' palace), favorable element |
| Energy and rest | How they rest | How does their energy work, and what wears them out? | HD Sacral and definition · element balance (energy framing, never medical) |

- **A rough or unknown birth time:** a line says the reading leaves out what depends on the time.

### 3.3 The copy path

- **Data note:** "Nothing leaves this device until you paste it."
- **"Copy prompt"** is the main action. Then buttons that open ChatGPT, Claude or Gemini in a new tab.
- **"Download"** saves `yuhd-reading-<label>-<date>.zip` with `prompt.md` and three images: `human-design.png`, `jyotish.png` (D1, in the visitor's chosen style) and `bazi.png`. The images are drawn from the same SVG components the chart page shows, with their fonts embedded so the Han characters and labels look the same.
- Copying or downloading saves the request as *waiting* (§6.1) and opens the paste box.

### 3.4 Paste-back

- A box: "Paste the reading here to check it and keep it." At most 200 KB; longer text is refused with a plain message.
- The newest waiting request for this profile is chosen; with more than one, the visitor picks which prompt the reading answers, or "none of these".
- With no waiting request, or "none of these", the reading is checked against the profile's chart and today's timing.
- The checked reading shows a summary: "38 citations · 37 in your chart · 1 not found". "Keep it" saves it.

### 3.5 The reading view and citation cards

- The reading is drawn from the Markdown reader's tree (§5.2).
- Each citation is a small `⟦⟧` mark after its claim, and a button for keyboard and screen-reader users, named for the fact it cites.
- Tapping a found citation opens a card in place with:
  - the fact's label and value from the chart;
  - its meaning from 3c when one exists, or else the 3a "what this is" line for that kind of fact;
  - "See it on the chart", which opens `/chart` with that placement lit: the fact rows citing the ID are marked, the first is scrolled into view, and if the ID names a body, that body is selected as when tapped.
- When the profile's chart no longer has the placement (a convention changed since), the card says "Your chart now reads this differently" and has no chart link.
- **A tag not in the chart** is marked in place: "Not in your chart. The claim before it may be wrong." A **malformed** tag is marked "Not a citation yuhd can read."
- **Actions:** Print (the keepsake), Copy text, Show the prompt (when yuhd made it), Delete (with one confirmation).
- After a new reading is kept, the page notes that Safari may clear this site's data after 7 days without a visit, so print or download a copy, as `/profiles` says.

### 3.6 The keepsake

A print stylesheet for the reading view, so the browser can save it as a PDF: the profile's label, the date, the reading, and its citations as small marks. The site's chrome, the menu and the cards are left out.

### 3.7 Design

Like the chart page in 3a, `/reading` is designed as comps at 390 px and 1440 px, approved by the maintainer before it is built, and it follows `DESIGN.md`. The comps cover: the menu, child mode, the copy path, paste-back with its summary, the reading with a card open and a flagged tag, a rough birth time, and the printed keepsake.

## 4. The prompt

- `buildPrompt(envelope, timing, request, today)` is pure and returns one text.
- That text is what the visitor copies, what the own-key path sends as a single user message with no system prompt, and what phase 4 sends. What we send is what you can copy.
- English only. `PROMPT_VERSION` is saved with each reading.

**Its parts, in this order:**

1. **The task:** read one person's birth moment through Jyotish, Human Design and BaZi. yuhd computed the charts: use them as given and never recalculate.
2. **Who it is for:** age in whole years. In child mode: "written for the parent of a child aged N". Never the exact birth date, time or place.
3. **What to write:** the core; each chosen tick with its question and the factors it reads; the visitor's question, quoted and marked as theirs.
4. **The voice,** described in two or three sentences.
5. **Citations:** after every claim, a tag in the form `⟦id⟧` naming the factor behind it, using only IDs that appear in the data. Every fact in the data carries its ID or IDs beside it, for example `Moon in Ashlesha, pada 2 ⟦jy:moon:nakshatra:ashlesha:2⟧`.
6. **The output:** Markdown, with a title and then a `##` section for the core, each tick, and the question. About 500 words for the core, 250 per tick and 200 for the question; at most about 1,800 words.
7. **The rules:**
   - never cover lifespan or death timing, medical claims or diagnosis, pregnancy or fertility, or investment advice;
   - in child mode, never label or diagnose the child;
   - if a message reads like a crisis, respond with care and point to local emergency services and a helpline directory (the exact wording and directory are chosen and checked when the prompt is written);
   - claim precision, never physics: no planet acts on anyone.
8. **An uncertain birth time:** facts that depend on the time are listed as "depends on the birth time" with their possibilities, and the model is told not to build on them.
9. **The data, with an ID beside every fact:**
   - **Human Design:** type, strategy, authority, profile, definition, centers, channels, incarnation cross, the 26 activations.
   - **Jyotish:** D1 with houses, nakshatras, dignities and house lords; D9; D10; the dasha sequence.
   - **BaZi:** the four pillars with hidden stems and ten gods; the day master and its strength; element balance; the favorable element; clashes; luck pillars, quoted by `startRange` for a window.
   - **Now:** today's date, the current maha, antar and pratyantar dasha with dates, the current luck pillar and this year's pillar, the changes in the next 12 months, transits, turning points.
   - The conventions line: ayanamsa, nodes, dasha year, day rollover, luck-pillar start, engine version.

**Size:** at most about 8K tokens for every fixture, estimated as characters divided by 4.

### 4.1 Round two, from eval run 2 (the maintainer, 2026-12-22)

Run 2's readings showed where the prompt let a model go wrong, and the maintainer asked for all of these before prompt version 1 ships:

- **Motion.** Each Jupiter or Saturn sign change in the next 12 months says when the planet is moving backward (retrograde), and so do today's transits. Run 2 read Jupiter's retrograde return to Cancer as a forward entry that "crosses back over your natal Jupiter"; it turns direct at Cancer 22.8° and never reaches the natal 18°. The engine adds `Ingress.retrograde` and `TimingReport.retrograde`.
- **Their own moments.** The engine finds the dates in the next 12 months when Jupiter or Saturn reaches the exact sidereal place of the natal Sun, the Moon, the ascendant, the ascendant's lord, or its own birth place (a return), with every pass of a retrograde loop: `TimingReport.contacts`, each `jy:contact:<body>:<point>`. With a birth-time range only the returns are found, at the window's middle, as Saturn returns are. The prompt lists them under their own heading, or says that there are none, so a reading never invents one. Saturn's sign changes and today's Saturn are named with their part of sade sati (Saturn's seven and a half years in the 12th, 1st and 2nd signs from the Moon) when the Moon's sign is settled. Saturn on its own place is the Jyotish Saturn return, measured in the sidereal zodiac; the sky's Saturn return among the turning points is tropical, so the two can be weeks or months apart, and the prompt says they are one return (final review, 2026-12-22).
- **Houses without a birth time.** When the ascendant needs an exact birth time, a part that reads houses or the ascendant says so and asks for that to be said in a line, then the rest read.
- **Citations.** A tag must name the fact its claim rests on; a claim no listed fact supports is left out, never given a nearby tag. A fact is tagged each time a claim leans on it, even if it was tagged before, so every paragraph's marks and the braid show what it rests on.
- **Forbidden questions.** No hint either way: no reassurance and no warning about health or how long anyone will live. Run 2 declined, then reassured ("a steady, deep well, not a fragile one"). The decline is one sentence in the model's own words, then a turn to what the charts can speak to, and the prompt never hands it a phrase: run 3 read the rule back ("This reading doesn't go there… I won't hint either way"). The reading never mentions its rules.
- **A returning reader.** `PromptInput.returning` is true when the profile already has a kept reading. The core is then about 200 words, from a fresh angle, and the 300 words it frees are shared among the chosen parts and the question, rounded to 50. With no part and no question chosen, the core stays whole. The menu (plan 1b) says so in a line.
- **American English.** Every prompt asks for it, the reading's and the eval judge's (the maintainer, after run 3: one Opus reading wrote "centres", "colours" and "favourable").

## 5. Citations and the reader

### 5.1 The citation check

- It uses the engine's `extractCitations` and `normalizeId`.
- Each tag is *found*, *not in this chart*, or *malformed*.
- The ID set is the union of `enumerateIds(envelope)` and `enumerateIds(timing)`, with timing as of the reading's prompt date, as the engine README says.
- That ID set is saved with the reading. A reading stays checked against the chart it was written for, even after a convention change.

### 5.2 The Markdown reader

- It reads headings, paragraphs, bold, italics, bulleted and numbered lists, quotes and rules. Everything else stays plain text.
- Links are shown as their text, not made clickable. Raw HTML is shown as text.
- Its output is a tree that Svelte draws, with citations as their own nodes. A reading is never inserted into the page as HTML.

## 6. Storage

### 6.1 IndexedDB version 2

The `yuhd` database moves to version 2. Version 1's stores are unchanged, and a new store is added:

| Store | Holds |
|---|---|
| `readings` (indexed by profile ID) | ID; profile ID; created time; state (*waiting* or *kept*); the request (ticks, voice, question, child mode); the prompt's date; `PROMPT_VERSION` and the engine version; the conventions in use; the prompt text; the source (copy, own key or free, with provider and model); the reading text; the saved ID set; the follow-up thread; for own-key readings stopped early, a flag that says so |

- Only the 5 newest *waiting* requests per profile are kept.
- Deleting a profile deletes its readings.
- "Forget everything" already clears IndexedDB and `localStorage`.
- The existing `BroadcastChannel` tells open tabs when a reading is kept or deleted.

### 6.2 `.yuhd` version 2

- Each profile carries its kept readings. *Waiting* requests are not exported.
- Import treats readings like charts, because nothing in a file is trusted: each reading's ID set is rebuilt from the stored input, the reading's conventions and its prompt date, with the engine as it is now.
- Version 1 files still import.

## 7. Your own key (Part 2)

- **Data note:** "Your browser sends the prompt straight to <provider>. yuhd's server never sees your key or your chart."
- **Two adapters:** Anthropic Messages, and OpenAI-compatible chat completions. Both stream, through one server-sent-events parser. Anthropic calls carry the header that allows a direct browser call.
- **Presets** live in one repo file: name, origin, adapter, the provider's key page, models endpoint, and recommended models.
  - hosted: Anthropic, OpenAI, OpenRouter, DeepSeek, Gemini, Mistral, Groq, xAI;
  - local: Ollama (`localhost:11434`) and LM Studio (`localhost:1234`).
- **CSP:** `connect-src` is built from the preset file by `security-headers.ts`, so the policy and the presets cannot drift. Adding a provider means a pull request; arbitrary endpoints are not allowed.
- **Models** are listed from the provider once a key is entered, with the recommended ones first.
- **Keys:**
  - held in memory by default;
  - "Remember on this device" is opt-in and stores the key in `localStorage`, with a warning that anyone using this browser can use it, and that any script running on the site could read it. The only script not served by yuhd.com is the maintainer's own Umami;
  - "Forget everything" clears them.
- **"Connect OpenRouter"** signs in with OAuth PKCE, so there is no key to copy, and pre-fills a spending cap if OpenRouter's sign-in accepts one (§10). The returned key is kept like any other. The code comes back in the query string, which Umami already excludes, and is useless without the verifier held by the page.
- **Streaming:** the reading appears as it is written, and complete tags are checked as they arrive. "Stop" ends it; a stopped reading can be kept, marked "stopped early".
- **Errors in plain words:** key rejected; out of credit or too many requests; model not found; prompt too long; can't reach the provider.
  - For Ollama, the last says to start it with `OLLAMA_ORIGINS=https://yuhd.com`; for LM Studio, to turn on CORS in its server settings.
  - Browsers that block a public page from reaching `localhost` (Safari's mixed-content rule, Chrome's local network permission) are checked during Part 2 and get a message that says so.
- **Follow-ups** are unlimited. Each sends the prompt, the reading and the thread so far. Replies are checked against the reading's saved ID set and kept in its thread.

## 8. Verification

### 8.1 The eval script

`pnpm --filter @yuhd/web eval:readings`, run by the maintainer, never in CI.

- **Fixtures:** about 6 charts, all made-up births or people who have died. Together they cover an exact time, a rough time, an unknown time, a child, all three voices and a spread of ticks.
- **Models:** Opus 5.5 and Sonnet 5.5 through the maintainer's Anthropic credentials. A GPT and a Gemini model, through OpenRouter, join when the maintainer has an OpenRouter key; until then the copy path's other chat apps are not measured (the maintainer, 2026-12-21).
- **Keys** come from environment variables. Before it calls anything, the script prints its estimated cost and asks to continue.
- **Per reading it measures:** the share of citations found in the chart; sentences with no tag, outside headings; a keyword scan for the banned topics, which flags passages for a person to read; words per section; tokens and cost.
- **The report**, in the git-ignored `.evals/` folder, puts the readings and the numbers on one page, so the maintainer judges specificity and voice by reading them.
- **Does the fact support the claim?** (from 2026-12-22) The citation check proves a tag is in the chart, not that it supports its sentence. A judge pass with Claude Haiku 5.5 rates each tagged sentence against the facts its tags name, as supported, partly or not; the report gives the share supported and lists the rest to read. One case is a returning reader.

### 8.2 Tests

- **`lib/reading` (Vitest, node):**
  - prompt snapshots for an exact time, a window, a child, each voice and 3 ticks;
  - the size budget (§4);
  - every ID printed in the data is one the engine lists for that chart;
  - the menu's limits and child-mode swaps;
  - the citation check;
  - the Markdown reader, including hostile input: script tags, raw HTML, links, very long text.
- **Storage and files (Vitest):** storage version 2 and its migration from version 1; `.yuhd` version 2 round trips, rebuilt ID sets, version 1 files; the `.zip` writer. In Part 2: the stream parser and both adapters.
- **Components (Vitest browser mode):** the menu, paste-back and its summary, the cards, flagged tags.
- **End to end (Playwright, phone and desktop):**
  - copy, and the download's contents;
  - paste-back with found, unknown and malformed tags;
  - a card's link lighting `/chart`;
  - child mode and a rough time;
  - the keepsake under print media;
  - no CSP violations, and axe on `/reading`.
  - In Part 2: stand-in providers for both adapters (a good stream, an error, a stop), and a test that a connection outside the presets is blocked, with a control that proves the test can catch one.
- **Before Part 2 ships,** the maintainer makes one real reading with each preset from a checklist.

### 8.3 Budgets

- Lighthouse runs `/reading` with a seeded profile and a kept reading: performance at least 90 on the reference phone and accessibility at least 95. On CI it is held instead to paint and layout budgets, like `/chart`, set at Part 1's finish from its first measured runs.
- The reading code adds no runtime dependency, and `/reading` never imports a value from `@yuhd/engine`'s index.

## 9. Build order

Each part merges to `main` and goes live when it is done.

**Part 1**

1. **Design:** comps for `/reading` (§3.7), approved by the maintainer.
2. **The prompt:** `lib/reading` with the menu and `buildPrompt`, and their tests.
3. **Evals:** the eval script and its first runs. The prompt is tuned with the maintainer until they approve sample readings. Nothing after this step starts until then.
4. **Citations and the reader:** the citation check and the Markdown reader.
5. **Storage:** IndexedDB version 2 and `.yuhd` version 2.
6. **The page:** the menu, the copy path, the download, paste-back, the reading view and its cards, and `/chart` lit from a link.
7. **The keepsake.**
8. **Finish:** e2e, Lighthouse, accessibility, PRODUCT.md and the overview updated, the README; then it ships.

**Part 2**

1. The stream parser and the two adapters.
2. The presets, `connect-src` built from them, and model lists.
3. Keys, "Remember on this device", and the OpenRouter sign-in.
4. Streaming, Stop and the errors.
5. Follow-ups.
6. Stand-in e2e tests and the maintainer's per-provider checklist; then it ships.

## 10. Open questions

1. Does OpenRouter's OAuth sign-in accept a pre-filled spending cap? Confirmed against their docs when Part 2's plan is written; if not, the pre-fill is dropped.
2. Do all 8 hosted presets still allow browser calls? Last checked 2026-12-17; checked again when Part 2's plan is written.
3. Which GPT and Gemini models the eval uses, once there is an OpenRouter key: chosen from OpenRouter's list then. Until then the evals measure Claude only (decided 2026-12-21).
4. The exact form of the lit-placement fragment on `/chart`: chosen in Part 1's plan, so that it cannot be confused with the chart-link payload `/chart` already reads.
