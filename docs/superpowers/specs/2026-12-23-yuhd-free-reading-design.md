# yuhd: free readings (phase 4)

- **Status:** approved in conversation, section by section (2026-12-23); the maintainer asked for this spec, then the plans, then native execution
- **Date:** 2026-12-23
- **Parent:** `docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md` §4.4 path 3, which this spec changes (§1.2)
- **Builds on:** phase 3b (`2026-12-21-yuhd-readings-3b-design.md`): the prompt builder (§4), citations (§5), the reading book (§3.5), the own-key adapters and follow-ups (§7), the reading evals (§8.1)
- **Platform:** Cloudflare Workers, on the maintainer's Workers Paid plan

## 1. Scope

Let a visitor who brings no key, and would rather not copy the prompt into a chat, have a reading written on the site: a few a day, free, with nothing to set up. The reading streams into the same book as an own-key reading, with its marks and citations, and is kept on the device like any other.

Free readings are for a visitor's own reading only: the menu's adult and child readings. The Saints & Sages pages don't use them.

### 1.1 Decisions taken with the maintainer (2026-12-23)

1. **Eight a day, two keys, one pool.** Eight free readings a day across two server keys, one Anthropic and one OpenAI. The slots alternate providers (four each); the visitor doesn't choose, and the book names the model that wrote the reading.
2. **One slot every three hours**, from 00:00 UTC (00:00, 03:00 … 21:00). A slot not taken stays open until taken that day; none carries into the next UTC day.
3. **Claude is Claude Opus 5.5. The OpenAI model is chosen by the evals** between gpt-6.2-sol ($2 / $10 per million tokens, the tier below the flagship) and gpt-6.3-astra ($8 / $40, OpenAI's flagship): sol serves if it reaches Opus's level, astra otherwise if it does. Until one passes, the OpenAI slots go to Claude. (The own-key checklist ran astra only because it heads the repo's recommended list.)
4. **Spend caps: $100 a month in each provider's console**, a backstop behind the Worker's own limit. At full use with every follow-up, Claude covering all eight slots (or astra its four) could reach it late in a heavy month; then free readings pause until the cap resets, and no slot is used up.
5. **"Email me my reading" is left out.** The reading is already kept on the device and can be printed as the keepsake or copied; emailing it would pass it through the Worker a second time and spend the email tier on more than sign-in codes.
6. **The Worker builds the prompt** from the chart data the browser sends, so the keys the maintainer pays for can only ever write a yuhd reading; **one Durable Object keeps the ledger** (approach A of three, over D1 and over relaying a prompt the browser built).

### 1.2 Changes to the overview spec and PRODUCT.md

- **Overview §4.4 path 3:** 8 a day across Anthropic and OpenAI, one every three hours (was 3 a day on Opus at 00:00, 08:00 and 16:00 UTC); the data note names both providers; "Email me my reading" is dropped; follow-ups stay at 3, for 7 days.
- **The footer** ("Your birth details are never sent") becomes: "Your birth details stay on your device unless you ask for a free reading; then your chart passes through our server to write it, and isn't kept." PRODUCT.md's privacy line changes the same way.

## 2. The visitor's flow

1. **Where it lives.** The reading menu gains a third path, "Or have it written here, free", in the menu's foot, first among the second paths (above "your own key"), with live status: "A free reading is open now", or "The next opens at 6:00 pm" in the visitor's own time. Copy prompt stays the page's main action: free readings are scarce and the copy path always works. Until free readings are configured (§7), the path doesn't show.
2. **Asking for a code.** The visitor gives an email, passes the Turnstile check (usually invisible), and presses "Send me a code". If a slot is open and the email isn't disposable, a six-digit code goes out, and **the slot is held for that person for 10 minutes**: a code never leads to "just taken", and each slot costs one email at most. **The page never says whether an address has had a free reading:** one that has, in the last 30 days, gets the same answer, and by email a note instead of a code: the day of its free reading, the day its next one opens, and that the prompt can be copied or the visitor's own key used meanwhile. Only the inbox's owner learns it (§4).
3. **Entering the code.** The slot becomes theirs and the reading starts at once, streaming into the book as an own-key reading does: Stop, the marks lighting, the figures gathering.
4. **The finished reading** is kept on the device (`source: { path: 'free', provider, model }`); the book says it was a free reading and names its model ("written by Claude Opus 5.5").
5. **Follow-ups.** "Your questions" on the last page allows 3 follow-ups, for 7 days, with a count ("2 questions left"). A follow-up is answered only about the chart its reading was written from, with a smaller cap (8,000 tokens) than a reading.
6. **When things go wrong:**
   - **A failure before any text:** the reading may be tried again with the same token for 10 minutes; if it isn't, or that fails too, the slot and the email's 30-day mark are handed back and the page says the visitor can ask for a new code. A reading begun but silent for 10 minutes (a hung stream, or the Worker cut off before any words) is handed back the same way.
   - **A drop partway:** the partial reading can be kept, marked as cut short, as own-key does; the slot counts as used.
   - **A spend cap reached:** the page says free readings are paused; no slot is used up.
   - **A code entered too late:** the hold lapses, the slot returns to the pool, and the page says so.
   - **A visitor who stops or drops before any words:** that counts as a failure before any text (the provider is told to stop), so the same token may try again.
   - **A code that didn't arrive:** the visitor may ask again while the hold lives, for up to three codes in all, a minute apart; a wrong code's tries carry over.
7. **The data note** on the free path says what the footer says, that Anthropic or OpenAI writes the reading under its API terms, and that "we keep a hashed email and the date for 30 days, a hashed internet address for the day, and a hash of the chart for 7 days" (all three named since 2026-12-24; it first named only the email).

## 3. The Worker's API

All under `/api/free/`, which already runs through the Worker first (`run_worker_first`). Requests are JSON POSTs (status is a GET) whose `Origin` must be the site's own; the API sends no CORS headers. Every refusal carries a `kind` the page turns into words; besides each endpoint's own, any post may be refused as `request` (a body the endpoint doesn't take), `origin` (not from the site) or `unavailable` (free readings switched off).

| Endpoint | Takes | Gives |
|---|---|---|
| `GET status` | | `{ available, open, next, paused }`: whether free readings are configured, the slots open now, the next opening (ISO, or null), and whether neither provider can serve |
| `POST code` | `{ email, turnstile }` | `{ heldUntil }`, also for an address within its 30 days, which is sent a note instead of a code (§2, §4); or `none-open` (with `next`), `disposable`, `email` (not an address), `check` (Turnstile failed), `too-many` (hold limits, §4), `paused`, `send` (the email couldn't be sent; the hold is let go) |
| `POST verify` | `{ email, code }` | `{ token, provider, model, expires }`; or `wrong-code` (with `triesLeft`), `lapsed` |
| `POST reading` | `{ token, chart }` | the provider's own event stream, unchanged, with `X-Yuhd-Provider`; or `token`, `expired`, `chart` (data the prompt builder can't read), `writing` (being written now), `written` (already written), `paused`, `failed` (before any text; may retry, §2) |
| `POST follow-up` | `{ token, chart, reading, thread, question }` | the provider's event stream; or `token`, `no-more`, `expired`, `chart` (not the chart the reading was written from), `paused`, `failed` |

**The email, cleaned:** a plain address (full-width letters made plain and a trailing dot dropped; brackets, quotes, commas and comments refused, since mail reads `<ana@gmail.com>` as ana's own), lowercased, any `+tag` dropped, and the dots dropped in Gmail addresses (`gmail.com`, `googlemail.com`), so one inbox can't pass as many. The code goes to the plain address with its case and `+tag` kept.

**The chart** is what the browser builds the prompt from today (`PromptInput`): the envelope, its timing, the menu's request, the age, the local date, the time zone, the conventions and whether the profile is returning. Every string in it must be one the engine could have written (at most 200 characters, no line breaks, none of Markdown's or HTML's marks), and the prompt built from it at most 30,000 characters (an honest chart's runs 14,000 to 17,000), so the request can't steer the model or inflate the call. **Limits:** the whole body at most 256 KB, a question at most 600 characters, the reading text at most 40,000, the thread its earlier questions and answers in turn (a question first, an answer last, at most 6 turns), each question at most 600 characters.

## 4. The ledger

One Durable Object with SQLite storage; every change happens inside it, one at a time, so two visitors can never be given the same slot. Rows are pruned as their windows close. It holds no birth data, no prompt and no reading text.

| Table | Holds | Kept |
|---|---|---|
| `slots` | today's slots: index, provider, state (open, held, used), the hold's expiry and code | the UTC day |
| `codes` | a hash of each code, its hold, the IP hash that asked, its tries (5) and its expiry (10 minutes) | until used or expired |
| `emails` | an HMAC of the cleaned email under a secret pepper, so the list can't be reversed by hashing guesses, with the date of its last free reading | 30 days |
| `holds` | holds per cleaned-email HMAC and per IP hash (the IP under a salt that changes daily; an IPv6 address by its /64, one connection's range) | the UTC day |
| `readings` | id, provider, model, whether text has started, retries, follow-ups used, expiry (7 days), a keyed hash of the chart data it was written from (not the chart), which its follow-ups must match, so a change to the prompt builder's words leaves them open, and the email's HMAC only until text has started (a slot handed back needs it) | 7 days |
| `paused` | a provider paused after a spend-cap answer, a refused key or an unknown model, until when (an hour) | an hour |

**The schedule** comes from configuration: `perDay` slots, evenly spaced from 00:00 UTC (8 a day: every three hours). A slot opens at its time and stays open that day. Even slots go to Anthropic; odd slots to OpenAI when an OpenAI model is set and OpenAI isn't paused, otherwise to Anthropic.

**Holds.** A code request holds the earliest open slot for 10 minutes. Each cleaned email may hold at most once a UTC day, and each IP hash at most twice. An email asking again while its hold lives is sent another code for the same hold, up to three codes in all, a minute apart; a code's wrong tries carry over. A hold not verified in time returns the slot to the pool. **A mistyped address:** when the visitor uses another address, the page names the one it asked for before (`replaces`), and if that hold was made from the same IP hash it is let go at once, so the corrected address can take the slot; its holds stay counted, and a request from another IP lets nothing go.

**The 30-day rule** is written when a code is verified, and handed back with the slot after a failure (§2). **An address within its 30 days** that asks for a code is held a slot like any other, counted against its own and its IP's holds, but its code row carries a hash no code matches, and it is sent the note of §2 instead of a code, each time a code would be sent (up to three, a minute apart, as codes are). So neither the page's answer, its timing, the open count, nor a guessed code (`wrong-code`, its tries counting down) tells anyone else whether it has had a free reading; the hold lapses after 10 minutes like any unverified one.

**For testing,** the ledger's rules are plain functions over a small store interface: an in-memory store in tests, the Durable Object's SQLite in production; the clock is passed in.

## 5. Calling the providers

**The prompt** is built in the Worker by the same `buildPrompt` the browser uses (it is pure TypeScript and imports only types from the engine), and a follow-up by the same `conversation()` turns: the prompt, the reading, the earlier questions and answers, the new question. The token is checked first, so no prompt is built for a request without one; a chart the builder can't read is refused as `chart`.

**Claude** (`claude-opus-5-5`): streaming; 16,000 output tokens (what the evals ran with); `output_config.effort` set explicitly, at the level the evals choose (`medium` or `high`; the model's default is `medium`); thinking is always on with this model; server-side refusal fallbacks (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`), so a reading a classifier declines is finished by a fallback model rather than lost; and top-level `cache_control`, so a follow-up asked within 5 minutes reads the prompt from cache.

**OpenAI** (the model the evals choose): streaming, through the OpenAI-compatible request, with `max_completion_tokens` 16,000 (the own-key request sends no cap, which phase 3b noted makes answers longer).

**One place for the model settings.** The Worker builds each request with the own-key adapters' request builders, given the server key and the free path's options, and passes the provider's stream back unchanged, so the book reads a free reading with the very code that reads an own-key one. (Plain `fetch`, as the adapters already checked against both providers use, rather than a provider SDK.)

**Reading along.** The Worker reads a copy of the stream:
- **text started** (Anthropic's first `text_delta`, OpenAI's first non-empty `delta.content`): the slot is spent;
- **an error or refusal before any text** (a 200 that isn't an event stream, as a proxy's page, among them; it is answered `failed`, not passed on): a retry is allowed for 10 minutes, then the slot and the 30-day mark go back (§2);
- **a spend cap** (Anthropic: 429 with `error.details.error_code` `enforced_spend_limit_reached`, or 402 `billing_error`; OpenAI: 429 `insufficient_quota`), **or a refusal no retry mends** (401, the server's key refused; 404, the model unknown): that provider pauses for an hour, and the slot and the mark go back. A 403 doesn't pause it: providers refuse some regions and the Worker asks from near the visitor, so one visitor's 403 would pause it for everyone;
- a follow-up counts against the 3 only once its answer starts. A follow-up always goes to the reading's provider and model.

A reading takes about 50 to 80 seconds; waiting on a provider's stream costs the Worker no CPU time.

## 6. Privacy, security and abuse

- **Passes through, not kept:** the chart (which carries the birth details) goes through the Worker to the provider. The Worker's logging is off (`observability.enabled: false`) and request bodies are never logged.
- **The email** is used once, to send the code (or the note), and never stored; the ledger keeps only its HMAC and a date. **Whether an address has had a free reading** is told only to that address, by email (§2, §4).
- **Codes** are stored as hashes, live 10 minutes, and allow 5 tries.
- **Our keys write only readings:** the Worker builds every prompt (§5), within the limits of §3.
- **Tokens** are HMAC-SHA256 under a Worker secret, compared in constant time, carrying the reading's id, provider, model and expiry, nothing personal.
- **Holding slots hostage** is bounded by Turnstile on every code request and by the hold limits (§4).
- **Disposable emails** are refused against the CC0 `disposable-email-domains` blocklist, kept as a data file in the repo and updated by hand.
- **The Content Security Policy** adds `https://challenges.cloudflare.com` to `script-src` and `frame-src`; the Turnstile script loads only when the visitor opens the free path. `connect-src` needs nothing new: the API is on the site's own origin.
- **Secrets** are Worker secrets (§7); local development reads them from a git-ignored `.dev.vars`; none is in the repo.

## 7. Configuration and secrets

Only the operator changes these, as Worker configuration.

| Name | Kind | Value |
|---|---|---|
| `FREE_ENABLED` | var | `"false"` until the setup (§10) is done; while false, status says unavailable, the page hides the free path and the API refuses |
| `FREE_PER_DAY` | var | `"8"` (1 to 1440; the end-to-end tests run 1440, one a minute, so a slot is open whenever they start) |
| `FREE_FOLLOW_UPS` | var | `"3"` |
| `FREE_ANTHROPIC_MODEL` | var | `"claude-opus-5-5"` |
| `FREE_ANTHROPIC_EFFORT` | var | `"medium"` or `"high"`, from the evals |
| `FREE_OPENAI_MODEL` | var | `""` until the evals choose; then `"gpt-6.2-sol"` or `"gpt-6.3-astra"` |
| `FREE_EMAIL_FROM` | var | the sender, on the verified domain (for example `yuhd <code@yuhd.com>`) |
| `ANTHROPIC_BASE`, `OPENAI_BASE`, `RESEND_BASE`, `TURNSTILE_BASE` | var | the real endpoints by default; local stand-ins in end-to-end tests |
| `TURNSTILE_SITE_KEY` | var | Turnstile's site key (public), set in `wrangler.jsonc`; the status gives it to the page, so switching on needs no rebuild (plan 4b's ruling, in place of a build-time `PUBLIC_TURNSTILE_SITE_KEY`) |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `TURNSTILE_SECRET`, `RESEND_API_KEY`, `FREE_TOKEN_SECRET`, `FREE_EMAIL_PEPPER` | secret | set with `wrangler secret put` |

The Durable Object class is declared in `wrangler.jsonc`'s `exports`, with SQLite storage, and bound as `FREE_LEDGER`.

## 8. Design

An extension of the reading book's world, not a new one: the free path joins the menu's foot in the own-key path's language (own-key comps, `docs/design/3b-reading/`), with its states: open, next opening, email and Turnstile, code, writing, refusals, paused, and the follow-up count. It is built code-led from those approved comps under Impeccable, and the build ends with the design finish review and the motion review, and `DESIGN.md` and its sidecar updated from what shipped.

## 9. Verification

- **The evals, before free readings are switched on** (run by hand with `eval:readings`, which prints the cost and asks first): Opus 5.5 with the free path's settings at `medium` and `high` (the lower that holds quality sets `FREE_ANTHROPIC_EFFORT`); gpt-6.2-sol and gpt-6.3-astra on the same cases, through a new direct-OpenAI option in the harness so they're called as the Worker calls them. An OpenAI model passes if every case has all its marks found in the chart and its share of supported claims is within 5 points of Opus at the chosen effort. The maintainer reads one reading from each finalist before its model is set.
- **Tests, written first:** the ledger's rules; email cleaning, the blocklist, tokens, the request limits and provider-error sorting; the Worker's routes with an in-memory ledger and fake Turnstile, Resend and providers (every refusal, the happy path streaming, the slot handed back after an early failure, spend caps); the free path's states in the menu (Chromium and WebKit); end-to-end, the whole flow under `wrangler dev` against local stand-ins for the providers and Resend, with Cloudflare's always-pass Turnstile test keys (no real money or email in CI).
- **Lighthouse:** the reading page's budgets stand; Turnstile loads only on demand.
- **Before switching on:** one real free reading per provider, as the own-key checklist did.

## 10. Setup (the maintainer, outside the repository)

1. **Resend:** an account; yuhd.com verified as a sending domain (its DNS records in Cloudflare); an API key.
2. **Turnstile:** a widget for yuhd.com; its site key as `TURNSTILE_SITE_KEY` in `wrangler.jsonc`'s vars, its secret as a Worker secret.
3. **Provider keys:** an Anthropic key in a workspace with a $100 monthly spend limit; an OpenAI project key with a $100 monthly budget.
4. **Secrets:** the six secrets of §7, each with `wrangler secret put`; then `FREE_ENABLED` to `"true"` in `wrangler.jsonc`, deployed like any change.

## 11. Build order

1. **Plan 4a, the Worker:** the ledger and its Durable Object; email cleaning, the blocklist and tokens; the API's routes; calling the providers, reading along, and handing slots back; configuration and the migration; the harness's direct-OpenAI option. It ships with `FREE_ENABLED` false: nothing changes for visitors.
2. **Plan 4b, the page:** the free path in the menu, Turnstile and the CSP, the reading and follow-ups through the Worker, the record and the book's words, the end-to-end tests with local stand-ins, the footer, PRODUCT.md and the overview, and the design finish.
3. **Then, with the maintainer:** the evals (paid, at the maintainer's word) set the effort and the OpenAI model; the setup (§10); one live free reading per provider; `FREE_ENABLED` on.

## 12. Open questions

None blocking. The sender address (`FREE_EMAIL_FROM`) is the maintainer's choice at setup.
