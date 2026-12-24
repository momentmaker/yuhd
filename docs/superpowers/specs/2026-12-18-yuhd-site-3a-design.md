# yuhd phase 3a: the site and the charts

- **Status:** draft for review
- **Date:** 2026-12-18
- **Parent:** `docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md` (phase 3, §4.2, §4.5, the chart side of §4.6, §5)
- **Builds on:** the sky engine (`packages/engine`, spec `2026-12-17-yuhd-sky-engine-design.md`) and the phase 2 home page (`apps/web`, `DESIGN.md`, `PRODUCT.md`)

## 1. Scope

Phase 3 is split into three sub-projects, each with its own spec, plan and build:

| | What | When |
|---|---|---|
| **3a (this spec)** | yuhd.com cutover, birth details, the chart page, profiles on the device, deploys | first |
| **3b** | the reading menu, the shared prompt builder, the copy and own-key paths, citation checking, paste-back, keepsake | after 3a |
| **3c** | plain-language meanings for every value the chart page shows | written alongside 3b |

3a ends with a live yuhd.com where a visitor enters birth details, confirms how the time was read, and sees three engine-computed charts that are kept on their device. There is no AI reading yet.

**Not in 3a:** readings and anything that talks to an AI provider (3b); per-value meanings (3c); the free reading service (phase 4); the Hacker News launch (phase 5).

### 1.1 Decisions taken with the maintainer

1. Phase 3 is three sub-projects (above).
2. The chart lives on its own page, `/chart`; the home page stays the landing page.
3. Profiles: any number, each with a free label.
4. Birth time: exact, roughly, or unknown.
5. Jyotish charts: South Indian by default, with a North Indian toggle remembered on the device.
6. The new site replaces the old one on yuhd.com now, in 3a. The old stack is torn down right after the cutover is verified.
7. Umami page-view counting continues; nothing else tracks.
8. Interactive parts are Svelte 5 islands in the existing Astro site.
9. The charts must look magically cosmic: they are the centerpiece, designed with approved mockups before they are built (§5).

### 1.2 Changes to the overview spec

- **Profiles for anyone.** The overview's "Not doing" row lists "any reading about someone else". 3a allows any number of profiles with free labels, so that line no longer holds for charts. 3b decides how child mode is triggered (for example, from age) and how readings treat profiles that are not the visitor.
- **Cutover moves from phase 5 to phase 3a.** Phase 5 keeps the launch itself.
- **Analytics.** The overview names no analytics. The site keeps the existing Umami page-view counting (§7.2) and says so in its data note.

PRODUCT.md and the overview are updated to match when 3a's plan starts.

## 2. Architecture

### 2.1 Pages

| Path | What it is |
|---|---|
| `/` | The landing page with the live sky (existing). Its sentence form now leads into the birth-details flow (§3). |
| `/chart#<profile-id>` | The chart hub (§4). The profile ID sits in the URL fragment, which browsers never send to a server. |
| `/profiles` | The list of profiles: rename, delete, export, import, "forget everything" (§6). |

All three are static Astro pages. Interactive parts are Svelte 5 components hydrated with `client:only="svelte"`, because charts are drawn from data that exists only in the visitor's browser.

### 2.2 Code layout (`apps/web/src`)

- `lib/`: plain TypeScript with no UI. Birth-time resolution, place search, storage, the `.yuhd` format, the engine client store. Unit-tested in Vitest.
- `components/*.svelte`: the charts and controls. They draw from a chart envelope and never compute astrology themselves.
- The existing `scripts/home.ts` and its simplified sky model stay for the landing page, which never loads the engine.

### 2.3 The engine in the site

- The build copies `packages/engine/dist/worker/` to `/engine/` and reads the worker file name from `dist/worker/.vite/manifest.json` (`manifest["src/worker/worker.ts"].file`).
- `/chart` starts the worker lazily through `createEngineWorker(url)` and `createEngine()`. One client per page is shared through a Svelte store.
- After a worker failure the store calls `terminate()` and starts a new client before retrying.
- The engine needs a secure context; yuhd.com and localhost both qualify.
- If the engine cannot start (no WebAssembly, a blocked worker, a failed file check), the chart page says so in plain words, keeps the birth details, and offers "Try again", which starts a fresh client. Error codes from `EngineError` are mapped to these messages; none is shown raw.

### 2.4 Data flow

1. The form yields a place, a local date and a time mode.
2. `lib/` resolves it to a UTC instant or a UTC window (§3.3) and a confirmation sentence.
3. On "Looks right", the engine computes the chart, its sensitivity, and timing as of today.
4. The profile is saved to IndexedDB with its envelope (§6).
5. `/chart` draws from the saved envelope. A convention change recomputes and saves.

### 2.5 Engine work first

The five items parked at the end of phase 1 are 3a's first engine task:

1. README: `init()` can also reject with `ephemeris-load-failed` without a secure context.
2. README and client: after a worker error, call `terminate()` before retrying (the store in §2.3 does).
3. The client turns a `postMessage` `DataCloneError` into `EngineError('invalid-input')` and settles its pending entry.
4. `./worker` becomes a URL-only entry; the source-worker default moves to a test-only module, so the site build cannot emit a second, unused worker.
5. WASM gzip headroom (2.3 KB): measure again after these changes and record the margin.

## 3. Birth details

### 3.1 The form

The home page's sentence form stays: "I was born on __ at __ in __", inputs as underlined words (`DESIGN.md`, Sentence Form). Under it:

- **Time mode:** exact, roughly, or "I don't know".
- **Sex,** optional, with its reason in plain words: "This only sets which way your BaZi luck pillars run. Skip it and we leave them out." Female, male, or skip. Never assumed.
- **Profile name,** optional and free-form.

Dates run from 1800 to today.

### 3.2 Place search

- A generator in `tools/places/` builds a compact file from GeoNames `cities15000` (CC BY 4.0, about 34k places), with `admin1CodesASCII.txt` and `countryInfo.txt` for region and country names. The output is committed, pinned to the dump date and the SHA-256 of each input file, like the engine's fixtures.
- The file loads on the visitor's first keystroke.
- Matching ignores case and accents, matches word prefixes, and ranks by population.
- Results read "Springfield, Illinois, United States".
- Under the results: "Not listed? Pick the nearest town."
- The site credits GeoNames (CC BY 4.0) in the footer and in `THIRD_PARTY_NOTICES.md`.

### 3.3 From local time to UTC

Each place carries its IANA zone. The browser's time-zone database gives the offset for the birth date.

- **Clocks going back.** If the local time occurred twice, the visitor picks the earlier or the later one.
- **Clocks going forward.** If the local time never existed, we say so and suggest the time an hour later.
- **Before standard time.** If the birth predates the zone's adoption of standard time, we use the birthplace's local mean time, `longitude / 15` hours from UTC. A small table generated from tzdata at build time gives each zone's first standard-time transition. The browser's own "LMT" offset is not used, because it belongs to the zone's reference city, not the birthplace.
- **Roughly.** A time plus a width (±15 min, ±1 h, ±3 h), or a part of the day: night 00:00–06:00, morning 06:00–12:00, afternoon 12:00–18:00, evening 18:00–24:00. The window's ends are each resolved with the rules above.
- **Unknown.** The whole local day, 00:00 to 24:00, which can be 23 or 25 hours long.

Windows go to the engine's unknown-time path (window of at most 36 h).

### 3.4 Confirmation

The result is always shown before anything is saved:

- "7:12 PM, read as UTC−7 (PDT)"
- "between 2 and 4 PM, read as UTC+9 (JST)"
- "read as Sacramento's local mean time, UTC−8:05"

Only "Looks right" saves. "Change" goes back to the form with the values kept.

### 3.5 The kept sky becomes a profile

The home page's "Keep this sky on this device" (today in `localStorage`) now saves a profile. An existing kept sky is migrated into a profile once. The home page's dashed rings on today's arc come from the active profile.

## 4. The chart page

### 4.1 Header

- The profile name and the confirmation sentence.
- A profile switcher and "Edit birth details".
- One quiet line naming the conventions in use, the engine version and its commit.
- Engine warnings in plain words: Moshier ephemeris outside 1800–2399, high latitude, luck pillars omitted, unknown time.

### 4.2 The three charts and their facts

Each chart has a facts list beside it. The list is also the text equivalent of the drawing for screen readers and keyboard users.

- **Human Design:** type, strategy, authority, profile, definition, centers, channels, incarnation cross, and all 26 activations.
- **Jyotish:** ascendant; Moon nakshatra and pada; each graha's sign, house, nakshatra and dignity; vargottama marked; D1, D9 and D10 tabs.
- **BaZi:** the four pillars with hidden stems and ten gods; day master and its strength; element balance; favorable element.

### 4.3 Birth-time sensitivity

- **Exact time:** each fact with a sensitivity entry carries its sentence, for example "Your HD type holds if your birth time is right within ±9 minutes."
- **Window (roughly or unknown):** a fact that changes inside the window reads "depends on your birth time" and lists the possibilities from `windowVariation`. Nothing is guessed. Luck pillars for a window are quoted by `startRange`.

### 4.4 Now

A strip with the current maha, antar and pratyantar dasha and their dates, the current luck pillar, and this year's pillar. Below it, the next turning points: dasha changes, the next luck pillar, Saturn returns, the Uranus opposition. All from the engine's `timing` as of today, computed each time the page opens.

### 4.5 Meanings

- Every fact has a meaning slot keyed by its citation ID (for example `hd:authority:sacral`).
- 3a writes only the "what this is" line for each kind of fact, about 30 of them ("Authority is how you're built to decide").
- 3c fills the slots by adding content files under those IDs; the chart page shows them with no code change. Until then the slot is empty, not a placeholder sentence.

### 4.6 Conventions panel

For practitioners, collapsed by default:

| System | Choices (from the engine) |
|---|---|
| Jyotish | ayanamsa; node: mean or true; dasha year: 365.256364, 365.25 or 365.2425 days |
| Human Design | node: true or mean |
| BaZi | day rollover: 23:00 or 00:00; luck-pillar start: default, china95, lunar-sect1, lunar-sect2 |

A change recomputes the chart, is saved with the profile, and marks the conventions line "changed from default".

## 5. Chart visuals

The charts are the product's centerpiece and must feel magically cosmic, inside `DESIGN.md`'s rules: light marks measurement, there are no gold zodiac wheels or decorative stars, and the wonder comes from the real sky.

### 5.1 One sky, three charts

- The page opens under **the sky at your birth**: the real star field over the birthplace at the birth moment, drawn from the engine's positions, in the home page's sky language.
- The three charts sit on the ground below it.
- Hairline threads run from every placement up to its body in that sky. Selecting a body (tap, hover or keyboard focus) lights it in every place it appears: its Jyotish sign cell, its gates in the bodygraph, its spot in the birth sky, and, for the Sun's solar term, the BaZi month pillar it sets.

### 5.2 Each chart as light

- **Bodygraph:** centers as hairline shapes; a defined center glows faintly from within; defined channels are threads of light. Personality and design activations take two lights, warm arc light and a cooler starlight.
- **Jyotish (South Indian; North Indian on the toggle):** fine sign cells; each graha drawn as a star in its true color and relative brightness; the nakshatra ring traced along the border; the ascendant marked by the meridian line. Switching D1, D9 and D10 moves the grahas between cells, so the division is visible.
- **BaZi:** the four pillars as columns of Han characters lit like windows, hidden stems as fainter points inside them; luck pillars as a timeline with now lit; the element balance as five lights of different strength.

### 5.3 Motion

- On first view each chart gathers from stardust, the same stardust that forms the birth mark on the home page.
- Afterwards, only slow breathing.
- `prefers-reduced-motion` and `?still` get a settled, static chart.
- Animation pauses when the page is hidden.

### 5.4 How the visuals are made

1. Impeccable mockups of the birth sky and each of the three charts, at phone and desktop sizes.
2. The maintainer approves them before the chart components are built.
3. A finish review checks the built charts against the approved mockups and `DESIGN.md`.

## 6. Profiles and storage

### 6.1 IndexedDB

Database `yuhd`, version 1:

| Store | Holds |
|---|---|
| `profiles` | ID, label, created and updated times; birth details as entered (place, zone, local date, time mode, window, sex); the resolved engine input; conventions override; the envelope with its sensitivity |
| `settings` | the active profile; the Jyotish chart style |

Timing is not stored. 3b adds stores for readings and follow-up threads by a schema migration.

If IndexedDB is unavailable (some private-browsing modes), the chart still works for that visit, held in memory, and the page says: "This window can't keep your chart. Export it to keep a copy."

### 6.2 Engine updates

A profile whose envelope came from an older engine version is recomputed from its stored input when it opens, and the page says "recomputed with engine <version>". The birth details as entered never change.

### 6.3 Export and import

- `.yuhd` is versioned JSON: `{ "format": "yuhd", "version": 1, "exportedAt": "...", "profiles": [...] }`, holding one profile or all of them.
- Import validates the file's shape, then recomputes every chart from the stored inputs and conventions. An envelope in the file is never trusted.
- A profile whose birth details as entered and label equal an existing profile's asks: keep both or replace.

### 6.4 Forget everything

One confirmation, then it clears IndexedDB, `localStorage`, `sessionStorage` and the service worker's caches, and returns to the home page with: "Everything this site kept on this device is gone."

### 6.5 Staying on the device

- After the first profile is saved, the site requests `navigator.storage.persist()`.
- `/profiles` says whether the browser granted it. If not, it suggests exporting a copy or installing the site, because Safari may clear site data after 7 days without a visit.

### 6.6 Installable and offline

- A web manifest with the mark as icon and Night Zenith (#03050b) as theme color.
- A small service worker caches the site and the hashed engine files, so saved charts open offline. Pages are network-first, so a deploy shows on the next visit.

### 6.7 Several tabs

A `BroadcastChannel` keeps open tabs in step when a profile is added, renamed or deleted.

## 7. Hosting, deploys and cutover

### 7.1 The Worker

- One Cloudflare Worker, `yuhd`, serves `apps/web/dist` as static assets. Its config (`wrangler.jsonc`) is in the repo.
- Its script runs only when no asset matches: the old site's paths answer **410 Gone**, from a committed list of path prefixes taken from `yuhd-archive`; anything else answers **404**. Phase 4 adds `/api/*` here.
- `www.yuhd.com` redirects to `yuhd.com` with 301.

### 7.2 Headers (`_headers`)

- **CSP:** `default-src 'self'`; `script-src 'self' 'wasm-unsafe-eval' https://analytics.walktalkmeditate.org`; `worker-src 'self'`; `connect-src 'self' https://analytics.walktalkmeditate.org`; `img-src 'self' data:`; `style-src 'self'`, with Astro's `build.inlineStylesheets: 'never'` so no inline `<style>` is emitted (Svelte sets dynamic styles through the CSSOM, which CSP allows); `frame-ancestors 'none'`; `base-uri 'none'`; `form-action 'self'`. 3b widens `connect-src` to the provider presets and `localhost`.
- Also HSTS, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff` and a minimal `Permissions-Policy`.
- **Caching:** `/engine/*` and `/_astro/*` are `public, max-age=31536000, immutable`; HTML revalidates on every visit.
- A Cloudflare Compression Rule covers `*.se1` under `/engine/`.

**Umami.** The existing script from `analytics.walktalkmeditate.org` with the existing website ID, deferred, with `data-exclude-search="true"`, `data-exclude-hash="true"` and `data-do-not-track="true"`. Page views only, no custom events. The site's data note says: "We count page visits with Umami, without cookies. Your birth details stay on your device unless you ask for a free reading; then your chart passes through our server to write it, and isn't kept." (changed by the free-reading spec, 2026-12-23)

### 7.3 Deploys

- GitHub Actions on every push to `main`: lint, typecheck and tests, then the engine and web builds, then `wrangler deploy`.
- Secrets the maintainer adds: `CLOUDFLARE_API_TOKEN` (Workers and this zone only) and `CLOUDFLARE_ACCOUNT_ID`.
- The footer shows the live commit, linked to its page on GitHub (AGPL §13).
- Pull requests run build and tests only.
- `robots.txt`, `sitemap.xml`, and a title, description and social image per page, setting both `og:image` and `twitter:image`.

### 7.4 Cutover runbook

Each step that touches the live zone waits for the maintainer's OK.

1. Deploy to the Worker's `workers.dev` address and check it: the engine loads, the CSP reports nothing, offline works, Umami counts.
2. Remove the 7 routes of the `yuhd-intake-paused` Worker and the DNS records that point at the old server.
3. Attach `yuhd.com` and `www.yuhd.com` to the new Worker.
4. Check the live site, a sample of old paths for 410, the headers and TLS.
5. Run the teardown checklist (§7.5).

### 7.5 Teardown checklist

Irreversible; run by the maintainer, or step by step with the maintainer's OK, only after §7.4 step 4 passes. It removes only yuhd's own resources:

- the prod database and its backups;
- the fulfill-workdir volume and the local `.fulfill-workdir`;
- SES;
- the Telegram bot;
- the old Stripe products and webhook (the Stripe account stays, for donations later);
- yuhd's applications in Coolify.

It does **not** touch the Umami instance at `analytics.walktalkmeditate.org` or any other site on the same server.

## 8. Verification

### 8.1 Tests

- **`lib/` (Vitest):**
  - time resolution: folds, gaps, the standard-time table, rough windows across a DST change, 23 h and 25 h days;
  - place search: ranking, accents, region labels;
  - storage: an IndexedDB stand-in, the kept-sky migration, `.yuhd` round trips and rejection of bad files, recompute on engine change;
  - the Worker's 410 and 404 matching.
- **Components (Vitest browser mode, Chromium and WebKit):** selecting a body lights it in all three charts and the birth sky; D1, D9 and D10 switch; a convention change recomputes and saves; window charts show "depends on your birth time".
- **End to end (Playwright, phone and desktop sizes):** birth details, confirm, chart, reload, offline, export, import, forget everything. The suite runs against the built site on a dedicated port, never a shared `:3000`.
- **Accessibility:** axe on every page; keyboard-only runs through the form and the chart page.
- **After each deploy:** a smoke check of yuhd.com for headers, CSP, caching, one 410 and the footer commit.

### 8.2 Budgets

- The landing page never loads the engine; CI fails if it does.
- Lighthouse (mobile): performance at least 90 on `/` and on `/chart` with a seeded profile, accessibility at least 95 on every page. These are measured on the reference phone, a desktop with its GPU throttled to the phone's CPU. CI's runners have no GPU, so the home sky, redrawn every frame, runs on the CPU there and its blocking time swings with the runner's hardware; on CI, `/` is held instead to budgets for first contentful paint (2.4 s), largest contentful paint (2.5 s), speed index (3.9 s, raised from 3.4 s on 2026-12-24 by the maintainer, when faster runners, throttled harder by the script's calibration, held the unchanged page at 3.55 s) and layout shift (0.1), with its score and blocking time reported as warnings (amended 2026-12-21 by the maintainer). `/chart` sits at its floor there for the same reason (0.88 to 0.93 on one build, blocking time 330 to 468 ms), so on CI it is held instead to the median of its runs against budgets for first contentful paint (0.4 s), largest contentful paint (0.7 s), speed index (0.9 s) and layout shift (0.1), with its score and blocking time reported as warnings; every other floor is unchanged (amended 2026-12-21 by the maintainer).
- The engine's size and speed budgets keep running.
- Chart animation holds a smooth frame rate under 4× CPU slowdown, measured with a performance trace of `/chart`.

## 9. Build order

Each milestone merges to `main` and, from milestone 1 on, goes live.

1. **Cutover:** Worker, headers, Umami, deploys, footer commit, robots, sitemap, social images; then the runbook (§7.4) and teardown (§7.5).
2. **Engine wiring:** the parked engine items (§2.5), `/engine/` serving, the engine client store.
3. **Birth details:** the places generator, search, time zones, the three time modes, confirmation, sex.
4. **Profiles and storage:** IndexedDB, the kept-sky migration, `/profiles`, export, import, forget everything, `persist()`, the service worker, several tabs.
5. **Chart design:** mockups of the birth sky and the three charts, for approval (§5.4).
6. **Chart page:** components, threads, facts lists, sensitivity, the now strip, the conventions panel, the "what this is" lines, the meaning slots.
7. **Finish:** review against the mockups and `DESIGN.md`; Lighthouse and accessibility passes.

## 10. Open questions

1. The list of old paths that answer 410 is drawn from `yuhd-archive`'s routes during milestone 1; confirm it covers the celebrity pages and reading links that were shared publicly.
2. Social images: one shared image, or one per page drawn from the live-sky look? Decided in milestone 1 with Impeccable.
