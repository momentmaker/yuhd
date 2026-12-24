# yuhd free readings, plan 4b of 2: the page — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. The maintainer chose native execution (superpowers:executing-plans).

**Goal:** The page side of free readings: the neutral answer to an address that has had its free reading (in the Worker), the free path in the reading menu's foot (live status, email with Turnstile's check, the code), the reading and its questions written through the Worker into the same book and kept as a free reading by its model, Turnstile in the Content Security Policy, the whole flow end to end against local stand-ins, and the footer's and documents' words; then the design finish.

**Architecture:** A small client (`src/lib/reading/free/`) speaks the API plan 4a built: status, code, verify, and the reading and follow-up streams, read with the own-key adapters so the book reads a free reading with the code that reads an own-key one. A `FreePath` component joins the menu's foot after "Take it to a chat"; Turnstile's script loads only when the visitor opens it. `ReadingPage` writes with either the visitor's key or a free reading's token (a `Writer`), sending the chart data so the Worker builds the same prompt, and keeps a free reading's token and chart in the device's settings for its questions' 7 days. Free readings stay switched off (`FREE_ENABLED` false): with them off, the status answers unavailable and the page shows no free path.

**Tech Stack:** Astro 6 and Svelte 5, Vitest 5 (node project; browser project in Chromium and WebKit), Playwright, Wrangler 4.176 (`wrangler dev`, two instances in the e2e run), Cloudflare Turnstile (explicit rendering), TypeScript.

**Spec:** `docs/superpowers/specs/2026-12-23-yuhd-free-reading-design.md` (binding): §1.2 the footer and the documents, §2 the visitor's flow, §3 the API, §4 the 30-day rule, §6 privacy and the CSP, §7 configuration, §8 design, §9 verification, §11 build order (this is its plan 4b). Plan 4a (`docs/superpowers/plans/2026-12-23-yuhd-free-reading-4a.md`) built the Worker this plan speaks to.

## Global Constraints

- "Or have it written here, free" sits in the menu's foot, first among the second paths (above "your own key"); Copy prompt stays the page's main action; until free readings are configured, the path doesn't show (spec §2 step 1).
- Its live status: "A free reading is open now", or "The next opens at 6:00 pm" in the visitor's own time (spec §2 step 1).
- The page never says whether an address has had a free reading: one that has, in the last 30 days, gets the same answer, and by email a note instead of a code (spec §2 step 2, §4).
- The Turnstile script loads only when the visitor opens the free path; the CSP adds `https://challenges.cloudflare.com` to `script-src` and `frame-src`; `connect-src` needs nothing new (spec §6).
- The finished reading is kept on the device (`source: { path: 'free', provider, model }`); the book says it was a free reading and names its model ("written by Claude Opus 5.5") (spec §2 step 4).
- "Your questions" allows 3 follow-ups, for 7 days, with a count ("2 questions left"); a follow-up is answered only about the chart its reading was written from (spec §2 step 5).
- A failure before any text may be tried again with the same token for 10 minutes; a drop partway keeps the partial reading, marked cut short, the slot used; a spend cap says free readings are paused (spec §2 step 6).
- The data note says what the footer says, that Anthropic or OpenAI writes the reading under its API terms, and that "we keep a hashed email and the date" (spec §2 step 7).
- The footer becomes: "Your birth details stay on your device unless you ask for a free reading; then your chart passes through our server to write it, and isn't kept." (spec §1.2)
- End to end, the whole flow under `wrangler dev` against local stand-ins for the providers and Resend: no real money or email in CI (spec §9).
- An extension of the reading book's world in the own-key path's language (own-key comps, `docs/design/3b-own-key/`), ending with the design finish review, the motion review, and `DESIGN.md` and its sidecar updated from what shipped (spec §8).
- Commit messages: no backticks, double quotes or `$`; each ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Turnstile's answer used twice** (Send another code, or a second request after a refusal): each answer is good once, so a reused one gets `check`; a person expects the second request to work. Pinned in Task 3 ("asks Turnstile for a fresh answer after each code, as each answer is good once").
2. **Stop pressed before the first words:** the Worker keeps the slot for a retry with the same token; a person expects to be able to write it again, not to have lost it. Pinned in Task 4 ("holds the reading to be tried again when the visitor stops before its first words").
3. **A typo in the address:** verify answers `lapsed`, and an address holds once a UTC day, so "ask for a new code" would be refused; a person expects to be pointed at the typo. Pinned in Task 2 ("words a wrong code with its tries left, and a lapsed one as a typo in the address may make it").
4. **Questions on another visit within the 7 days:** the Worker answers only about the exact chart the reading was written from; a person expects the page, reopened, still to ask free. Pinned in Task 5 ("still asks free once the page is opened again, from what this device kept").
5. **Free readings switched on with the Worker misconfigured, or out of reach:** the status request fails or answers oddly; a person expects no free path rather than a broken one. Pinned in Task 2 ("gives nothing while free readings are switched off, or the server can’t be reached or answers oddly").

## Rulings made while writing this plan

1. **Turnstile's site key is a Worker variable (`TURNSTILE_SITE_KEY`), given to the page with the status,** in place of spec §7's build-time `PUBLIC_TURNSTILE_SITE_KEY`: a build without it would hide the free path in the e2e build, and switching on would need a rebuild. The spec's §7 and §10 follow in Task 7. Cost if wrong: one variable moves back into the build.
2. **`POST /api/free/verify` also gives `questions`** (the Worker's `FREE_FOLLOW_UPS`), so the page's count can't drift from the Worker's setting. Cost if wrong: one field.
3. **The device keeps a free reading's token and the chart data it was sent with** in its settings (`freeReadings`) for the 7 days: the Worker holds a follow-up to a keyed hash of the prompt, and the record doesn't keep the time zone or whether the profile was returning, so the chart can't be rebuilt exactly. Not in the record, so a `.yuhd` export never carries the token. Cost if wrong: questions fail with `chart` after a reload.
4. **`FREE_PER_DAY` takes 1 to 1440** (was 1 to 24): the e2e Worker runs one slot a minute, so one is open whenever a run starts (it fails only in a run's first minutes after 00:00 UTC). Cost if wrong: a wider range for the operator, who sets 8.
5. **The e2e tests stand in for Turnstile's script** (a route that passes the check), with Cloudflare's always-passing test site key in the config, rather than loading the real script with the test keys: no network in CI. The free spec blocks the site's service worker, which otherwise fetches past Playwright's routes (WebKit loaded the real Turnstile). Cost if wrong: the real widget is first met in the live check before switching on.
6. **The free path opens on "Ask for a free reading"**, a quiet button, so Turnstile loads only then (spec §6); once open, its button takes the Ember and Copy prompt turns quiet, as own-key comps decision 5 does for a listed key. Cost if wrong: words and one Ember rule.
7. **A free reading stopped or broken partway offers only Keep it** ("Keep it as it is: a free reading is written once."): its slot was spent once its words began. Cost if wrong: none; the Worker would refuse a second writing as `written`.
8. **`lapsed` and a fifth wrong code don't say "ask for a new code"**: an address holds once a UTC day, so the words point to a typo, or to tomorrow. Cost if wrong: words.

## How this plan was made

Every task was built and run in a scratch clone before this plan was written: the code blocks below are that code, and each Expected line is what its run printed, red on the code before the task and green with it. The end-to-end task ran the whole free flow in Cloudflare's local runtime (a second `wrangler dev` with free readings on) against the local stand-ins, in Chromium and WebKit, and the whole existing suite beside it.

## Files

```
apps/web/worker/free/ledger.ts, routes.ts                the neutral answer (Task 1); the site key, questions (Tasks 2, 5)
apps/web/worker/free/config.ts, worker/index.ts, wrangler.jsonc   the site key (Task 2); the daily range (Task 6)
apps/web/src/lib/reading/free/api.ts, words.ts           the client and its words (Task 2)
apps/web/src/lib/reading/free/turnstile.ts               Turnstile on demand (Task 3)
apps/web/src/components/reading/FreePath.svelte          the free path (Task 3)
apps/web/src/components/reading/ReadingPage.svelte, Menu.svelte   writing a free reading (Task 4), its questions (Task 5)
apps/web/src/lib/reading/own-key/writing.ts, session.ts  the ended line, the record's source (Task 4)
apps/web/src/lib/reading/free/kept.ts, src/lib/storage/profiles.ts   what the device keeps for questions (Task 5)
apps/web/src/components/reading/FollowUps.svelte         questions asked free (Task 5)
apps/web/src/lib/security-headers.ts                     Turnstile in the CSP (Task 6)
apps/web/e2e/free-stand-ins.ts, e2e/free.spec.ts, playwright.config.ts   end to end (Task 6)
apps/web/src/components/SiteFooter.astro, PRODUCT.md, README.md, docs/superpowers/specs/*   the words (Task 7)
DESIGN.md                                                the finish (Task 8)
```

---

### Task 1: The neutral answer to a second free reading (the Worker)

**Files:**
- Test: `apps/web/worker/free/ledger.test.ts`
- Modify: `apps/web/worker/free/ledger.ts`
- Modify: `apps/web/worker/free/routes.ts`
- Test: `apps/web/worker/free/sign-in.test.ts`

**Interfaces:**
- Consumes: plan 4a's `Ledger` (`worker/free/ledger.ts`), `handleFree` (`worker/free/routes.ts`), `freeHarness` and `TOKYO_CHART` (`worker/free/testing.ts`).
- Produces: `HoldResult`'s ok case becomes `{ ok: true; heldUntil: number; fresh: boolean; recent: Recent | null }` with `export type Recent = { day: string; again: string }` (UTC days, YYYY-MM-DD); the `recent` refusal kind is gone from `HoldResult` and from `POST /api/free/code`, which answers `{ heldUntil }` for such an address too and emails it a note (subject `Your free yuhd reading`) once per hold.

- [ ] **Step 1: Write the failing tests**

`apps/web/worker/free/ledger.test.ts` (change):

```diff
diff --git a/apps/web/worker/free/ledger.test.ts b/apps/web/worker/free/ledger.test.ts
--- a/apps/web/worker/free/ledger.test.ts
+++ b/apps/web/worker/free/ledger.test.ts
@@ -37,14 +37,17 @@ describe('status', () => {
 describe('holding a slot for a code (spec §2, §4)', () => {
   it('holds the earliest open slot for 10 minutes', () => {
     const l = ledger();
-    expect([hold(l, 'a', T), l.status(T).open]).toEqual([{ ok: true, heldUntil: T + 10 * MIN, fresh: true }, 3]);
+    expect([hold(l, 'a', T), l.status(T).open]).toEqual([
+      { ok: true, heldUntil: T + 10 * MIN, fresh: true, recent: null },
+      3,
+    ]);
   });
 
   it('gives an email asking again while its hold lives a new code for the same slot and time, not another hold', () => {
     const l = ledger();
     hold(l, 'a', T, 'ip', 'first');
     expect([hold(l, 'a', T + MIN, 'ip', 'second'), l.status(T + MIN).open]).toEqual([
-      { ok: true, heldUntil: T + 10 * MIN, fresh: false },
+      { ok: true, heldUntil: T + 10 * MIN, fresh: false, recent: null },
       3,
     ]);
     expect(verify(l, 'a', T + MIN, 'second').ok).toBe(true);
@@ -111,10 +114,38 @@ describe('verifying a code (spec §2, §4)', () => {
     ]);
   });
 
-  it('starts the email’s 30 days: asking again before then is refused, with the date it may', () => {
+  it('holds a slot for an email within its 30 days as for any other, naming the day of its reading and of its next', () => {
     const l = ledger();
     written(l, 'a', T);
-    expect(hold(l, 'a', at('2027-01-10T10:00:00Z'))).toEqual({ ok: false, kind: 'recent', again: '2027-01-23' });
+    const later = at('2027-01-10T10:00:00Z');
+    expect([hold(l, 'a', later), l.status(later).open]).toEqual([
+      { ok: true, heldUntil: later + 10 * MIN, fresh: true, recent: { day: '2026-12-24', again: '2027-01-23' } },
+      3,
+    ]);
+  });
+
+  it('gives an email within its 30 days a hold no code verifies, its tries counting down as a wrong code’s do', () => {
+    const l = ledger();
+    written(l, 'a', T);
+    const later = at('2027-01-10T10:00:00Z');
+    hold(l, 'a', later);
+    hold(l, 'a', later + 2 * MIN, 'ip-a', 'second');
+    expect([verify(l, 'a', later + 3 * MIN), verify(l, 'a', later + 3 * MIN, 'second')]).toEqual([
+      { ok: false, kind: 'wrong-code', triesLeft: 4 },
+      { ok: false, kind: 'wrong-code', triesLeft: 3 },
+    ]);
+  });
+
+  it('counts the hold of an email within its 30 days against its own and its IP’s, as any other', () => {
+    const l = ledger();
+    written(l, 'a', T);
+    const later = at('2027-01-10T10:00:00Z');
+    hold(l, 'a', later, 'shared');
+    hold(l, 'b', later, 'shared');
+    expect([hold(l, 'c', later, 'shared'), hold(l, 'a', later + 11 * MIN, 'other')]).toEqual([
+      { ok: false, kind: 'too-many' },
+      { ok: false, kind: 'too-many' },
+    ]);
   });
 
   it('gives the email another free reading 30 days on', () => {
```

`apps/web/worker/free/sign-in.test.ts` (change):

```diff
diff --git a/apps/web/worker/free/sign-in.test.ts b/apps/web/worker/free/sign-in.test.ts
--- a/apps/web/worker/free/sign-in.test.ts
+++ b/apps/web/worker/free/sign-in.test.ts
@@ -1,10 +1,21 @@
 import { describe, expect, it } from 'vitest';
 import { readToken } from './crypto.ts';
-import { freeHarness, TEST_SECRETS } from './testing.ts';
+import { freeHarness, TEST_SECRETS, TOKYO_CHART } from './testing.ts';
 
 const MIN = 60_000;
 const ASK = { email: 'Ana+yuhd@Example.com', turnstile: 'passed' };
 
+/** Ana's free reading, written, then 17 days on: her address is within its 30 days. */
+async function readSeventeenDaysAgo(h: ReturnType<typeof freeHarness>): Promise<void> {
+  await h.call('code', ASK);
+  const { token } = (await (await h.call('verify', { email: ASK.email, code: h.lastCode() })).json()) as {
+    token: string;
+  };
+  await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
+  await h.settled();
+  h.advance(17 * 86_400_000);
+}
+
 describe('GET status (spec §3)', () => {
   it('says free readings are unavailable while they are switched off', async () => {
     const h = freeHarness({ enabled: false });
@@ -80,6 +91,44 @@ describe('POST code (spec §2, §3)', () => {
     expect(h.sent[0]?.to).toEqual(['ana@example.com']);
   });
 
+  it('answers an address that had a free reading in the last 30 days as any other, and emails it a note in place of a code', async () => {
+    const h = freeHarness();
+    await readSeventeenDaysAgo(h);
+    const response = await h.call('code', ASK, { 'CF-Connecting-IP': '203.0.113.9' });
+    expect([response.status, await response.json(), h.sent.length, h.sent[1]?.to, h.sent[1]?.subject]).toEqual([
+      200,
+      { heldUntil: '2027-01-10T10:40:00.000Z' },
+      2,
+      ['Ana+yuhd@Example.com'],
+      'Your free yuhd reading',
+    ]);
+  });
+
+  it('says in the note the day of its free reading and the day its next opens, with no code in it', async () => {
+    const h = freeHarness();
+    await readSeventeenDaysAgo(h);
+    await h.call('code', ASK, { 'CF-Connecting-IP': '203.0.113.9' });
+    const note = h.sent[1]?.text ?? '';
+    expect([note.includes('December 24, 2026'), note.includes('January 23, 2027'), /\d{6}/.test(note)]).toEqual([
+      true,
+      true,
+      false,
+    ]);
+  });
+
+  it('sends that note once: asking again while its hold lives answers the same and sends nothing more', async () => {
+    const h = freeHarness();
+    await readSeventeenDaysAgo(h);
+    await h.call('code', ASK, { 'CF-Connecting-IP': '203.0.113.9' });
+    h.advance(2 * MIN);
+    const again = await h.call('code', ASK, { 'CF-Connecting-IP': '203.0.113.9' });
+    expect([again.status, await again.json(), h.sent.length]).toEqual([
+      200,
+      { heldUntil: '2027-01-10T10:40:00.000Z' },
+      2,
+    ]);
+  });
+
   it('lets the slot go when the email couldn’t be sent', async () => {
     const h = freeHarness({ resendOk: false });
     const response = await h.call('code', ASK);
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run worker/free/ledger.test.ts worker/free/sign-in.test.ts`
Expected: FAIL, `8 failed | 42 passed (50)`: the ledger's five (each hold result now carries `recent`, the three new ones about an address within its 30 days) and sign-in's three about the note.

- [ ] **Step 3: Write the code**

`apps/web/worker/free/ledger.ts` (change):

```diff
diff --git a/apps/web/worker/free/ledger.ts b/apps/web/worker/free/ledger.ts
--- a/apps/web/worker/free/ledger.ts
+++ b/apps/web/worker/free/ledger.ts
@@ -22,6 +22,8 @@ const RESEND_GAP_MS = MINUTE;
 /** A reading that fails before any text may be begun again once; a second failure hands its slot back. */
 const FAILURES = 2;
 const EMAIL_DAYS = 30;
+/** The hash kept for the code of an email within its 30 days: no code's hash is empty, so none matches it (spec §4). */
+const NO_CODE = '';
 const HOLDS_PER_EMAIL = 1;
 const HOLDS_PER_IP = 2;
 
@@ -29,11 +31,15 @@ const HOLDS_PER_IP = 2;
 export type LedgerRules = { perDay: number; followUps: number; anthropicModel: string; openaiModel: string | null };
 
 export type LedgerStatus = { open: number; next: number; paused: boolean };
+/** An email within its 30 days: the day of its free reading, and the day its next opens. */
+export type Recent = { day: string; again: string };
 export type HoldResult =
-  /** `fresh` is false for another code sent for a hold that already lives. */
-  | { ok: true; heldUntil: number; fresh: boolean }
+  /**
+   * `fresh` is false for another code sent for a hold that already lives. `recent` is set for an email within its 30
+   * days, held a slot like any other but sent a note in place of a code, which nothing verifies (spec §4).
+   */
+  | { ok: true; heldUntil: number; fresh: boolean; recent: Recent | null }
   | { ok: false; kind: 'none-open'; next: number }
-  | { ok: false; kind: 'recent'; again: string }
   | { ok: false; kind: 'too-many' }
   | { ok: false; kind: 'paused' };
 export type VerifyResult =
@@ -90,15 +96,15 @@ export class Ledger {
 
   /**
    * Holds the earliest open slot for a code, for 10 minutes. An email asking again while its hold lives gets a new
-   * code for the same slot and time, which isn't another hold.
+   * code for the same slot and time, which isn't another hold. An email within its 30 days is held a slot all the
+   * same, its code matching nothing, so its answer tells no one else it has had a free reading (spec §4).
    */
   hold(input: { email: string; ip: string; codeHash: string; nowMs: number }): HoldResult {
-    const { email, ip, codeHash, nowMs } = input;
+    const { email, ip, nowMs } = input;
     const r = this.#tidy(nowMs);
     if (!this.#serves('anthropic') && !this.#serves('openai')) return { ok: false, kind: 'paused' };
-    const last = this.#sql.exec<{ day: string }>('SELECT day FROM emails WHERE email = ?', email).toArray()[0];
-    if (last)
-      return { ok: false, kind: 'recent', again: utcDay(Date.parse(`${last.day}T00:00:00Z`) + EMAIL_DAYS * DAY) };
+    const recent = this.#recent(email);
+    const codeHash = recent ? NO_CODE : input.codeHash;
     const live = this.#sql
       .exec<{ expires: number; sends: number; last_sent: number }>(
         'SELECT expires, sends, last_sent FROM codes WHERE email = ?',
@@ -113,7 +119,7 @@ export class Ledger {
         nowMs,
         email,
       );
-      return { ok: true, heldUntil: live.expires, fresh: false };
+      return { ok: true, heldUntil: live.expires, fresh: false, recent };
     }
     if (this.#holds(r.day, `e:${email}`) >= HOLDS_PER_EMAIL || this.#holds(r.day, `i:${ip}`) >= HOLDS_PER_IP) {
       return { ok: false, kind: 'too-many' };
@@ -144,7 +150,7 @@ export class Ledger {
         who,
       );
     }
-    return { ok: true, heldUntil, fresh: true };
+    return { ok: true, heldUntil, fresh: true, recent };
   }
 
   /** Lets a hold go when its code couldn't be sent: the slot reopens and the hold isn't counted. */
@@ -316,6 +322,13 @@ export class Ledger {
     return r;
   }
 
+  /** The day of an email's last free reading and the day its next opens, while it is within its 30 days. */
+  #recent(email: string): Recent | null {
+    const last = this.#sql.exec<{ day: string }>('SELECT day FROM emails WHERE email = ?', email).toArray()[0];
+    if (!last) return null;
+    return { day: last.day, again: utcDay(Date.parse(`${last.day}T00:00:00Z`) + EMAIL_DAYS * DAY) };
+  }
+
   #serves(provider: Provider): boolean {
     if (provider === 'openai' && this.#rules.openaiModel === null) return false;
     return this.#sql.exec('SELECT 1 FROM paused WHERE provider = ?', provider).toArray().length === 0;
```

`apps/web/worker/free/routes.ts` (change):

```diff
diff --git a/apps/web/worker/free/routes.ts b/apps/web/worker/free/routes.ts
--- a/apps/web/worker/free/routes.ts
+++ b/apps/web/worker/free/routes.ts
@@ -4,7 +4,7 @@ import { headersFor } from '../headers.ts';
 import type { FreeConfig, FreeSecrets, Provider } from './config.ts';
 import { hmacHex, type ReadingToken, readToken, signToken, sixDigits } from './crypto.ts';
 import { addressOf, cleanEmail, isDisposable } from './email.ts';
-import type { BeginResult, HoldResult, LedgerStatus, VerifyResult } from './ledger.ts';
+import type { BeginResult, HoldResult, LedgerStatus, Recent, VerifyResult } from './ledger.ts';
 import { failureOf, freeRequest, readAlong } from './providers.ts';
 import { bodyOf, codeBody, followUpBody, promptFrom, readingBody, verifyBody } from './requests.ts';
 import { utcDay } from './schedule.ts';
@@ -106,6 +106,41 @@ async function codeSent(deps: FreeDeps, key: string, to: string, code: string):
   }
 }
 
+/** A UTC day as the note says it: "December 24, 2026". */
+const dayWords = (day: string): string =>
+  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', {
+    month: 'long',
+    day: 'numeric',
+    year: 'numeric',
+    timeZone: 'UTC',
+  });
+
+/**
+ * Sends an address within its 30 days the note it gets in place of a code (spec §2): only its inbox learns that it has
+ * had a free reading, and when the next opens.
+ */
+async function noteSent(deps: FreeDeps, key: string, to: string, recent: Recent): Promise<boolean> {
+  const text = [
+    `You asked for a code for a free yuhd reading. This address had its free reading on ${dayWords(recent.day)}, and its next one opens on ${dayWords(recent.again)}.`,
+    '',
+    'Until then you can still have a reading: copy the prompt on the reading page into a chat, or write it with your own key.',
+    '',
+    "If you didn't ask for a code, you can ignore this email.",
+  ].join('\n');
+  try {
+    const response = await deps.fetch(
+      new Request(`${deps.config.resendBase}/emails`, {
+        method: 'POST',
+        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
+        body: JSON.stringify({ from: deps.config.emailFrom, to: [to], subject: 'Your free yuhd reading', text }),
+      }),
+    );
+    return response.ok;
+  } catch {
+    return false;
+  }
+}
+
 async function status(deps: FreeDeps): Promise<Response> {
   if (!deps.config.enabled || !deps.secrets) return json(200, { available: false, open: 0, next: null, paused: false });
   const now = await deps.ledger.status(deps.now());
@@ -130,10 +165,13 @@ async function code(request: Request, deps: FreeDeps, secrets: FreeSecrets): Pro
   const held = await deps.ledger.hold({ email: emailKey, ip: ipKey, codeHash, nowMs });
   if (!held.ok) {
     if (held.kind === 'none-open') return refused(409, 'none-open', { next: iso(held.next) });
-    if (held.kind === 'recent') return refused(403, 'recent', { again: held.again });
     return held.kind === 'too-many' ? refused(429, 'too-many') : refused(503, 'paused');
   }
-  if (!(await codeSent(deps, secrets.RESEND_API_KEY, to, digits))) {
+  // An address within its 30 days is answered as any other; its note goes once, with the hold it comes with.
+  const sent = held.recent
+    ? !held.fresh || (await noteSent(deps, secrets.RESEND_API_KEY, to, held.recent))
+    : await codeSent(deps, secrets.RESEND_API_KEY, to, digits);
+  if (!sent) {
     // A hold just made is let go; another code for a hold that lives keeps the hold, to be sent again.
     if (held.fresh) await deps.ledger.releaseHold({ email: emailKey, ip: ipKey, nowMs });
     return refused(502, 'send');
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run worker/free/ledger.test.ts worker/free/sign-in.test.ts`
Expected: PASS, `50 passed (50)`.

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web
git commit -m "feat(web): only an address's owner learns it has had a free reading" -m "An address within its 30 days asking for a code is held a slot like any other, counted against its own and its IP's holds, its code matching nothing, and sent a note in place of a code with the day of its reading and the day its next opens. The recent refusal, which told anyone who knew the address, is gone." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: The free API's client, its words, and Turnstile's site key in the status

**Files:**
- Test: `apps/web/src/lib/reading/free/api.test.ts`
- Create: `apps/web/src/lib/reading/free/api.ts`
- Test: `apps/web/src/lib/reading/free/words.test.ts`
- Create: `apps/web/src/lib/reading/free/words.ts`
- Test: `apps/web/worker/free/config.test.ts`
- Modify: `apps/web/worker/free/config.ts`
- Test: `apps/web/worker/free/reading.test.ts`
- Modify: `apps/web/worker/free/routes.ts`
- Test: `apps/web/worker/free/sign-in.test.ts`
- Modify: `apps/web/worker/free/testing.ts`
- Test: `apps/web/worker/index.test.ts`
- Modify: `apps/web/worker/index.ts`
- Modify: `apps/web/wrangler.jsonc`

**Interfaces:**
- Consumes: the own-key adapters (`anthropic`, `openai`, `sseEvents`, `ReplyPart`, `Fetcher`, `isRecord`), `PromptInput` (`src/lib/reading/prompt.ts`), `ThreadTurn`, `localDate`, `presetById`/`modelName`, `Problem`; plan 4a's `FreeConfig`/`freeConfig`, the Worker's `freeDeps`.
- Produces (`src/lib/reading/free/api.ts`): `FreeProvider = 'anthropic' | 'openai'`; `FreeStatus = { open: number; next: string | null; paused: boolean; siteKey: string }`; `FreeRefusal = { kind: string; next?: string; triesLeft?: number }`; `FreeToken = { token: string; provider: FreeProvider; model: string; expires: string }` (Task 5 adds `questions: number`); `FreeAnswer<T>`; `FreePart = ReplyPart | { kind: 'refusal'; refusal: FreeRefusal }`; `FreeOptions = { fetch?: Fetcher; signal?: AbortSignal; base?: string }`; `ReadingAsk`, `FollowUpAsk`; `freeStatus(options): Promise<FreeStatus | null>`; `askCode(email, turnstile, options): Promise<FreeAnswer<{ heldUntil: string }>>`; `verifyCode(email, code, options): Promise<FreeAnswer<FreeToken>>`; `streamFree(path: 'reading' | 'follow-up', ask, options): AsyncGenerator<FreePart>`.
- Produces (`src/lib/reading/free/words.ts`): `providerName`, `freeModelName(provider, model)`, `openingTime(iso, now, timeZone)`, `statusLine(status, now, timeZone)`, `codeWords(refusal, now, timeZone)`, `verifyWords(refusal)`, `readingWords(refusal)`, `followUpWords(refusal)`, `freeProblemWords(problem, provider)`.
- Produces (Worker): `FreeConfig.turnstileSiteKey` from the `TURNSTILE_SITE_KEY` var; `GET /api/free/status` adds `siteKey` while available; switched on without it, a request fails naming it.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/free/api.test.ts` (new):

```ts
import { describe, expect, it } from 'vitest';
import type { ReplyPart } from '../own-key/adapter.ts';
import { askCode, type FreePart, freeStatus, streamFree, verifyCode } from './api.ts';

const BASE = 'https://yuhd.test';
const CHART = { envelope: {}, timing: {} } as never;
type Seen = { url: string; method: string; body: unknown };

/** A stand-in server: what each request asked, and the answer `answer` gives. */
function server(answer: (request: Request) => Response | Promise<Response>) {
  const seen: Seen[] = [];
  const fetch = async (request: Request): Promise<Response> => {
    const body = request.method === 'POST' ? await request.clone().json() : null;
    seen.push({ url: request.url, method: request.method, body });
    return answer(request);
  };
  return { seen, options: { fetch, base: BASE } };
}

const event = (name: string, data: unknown): string => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const CLAUDE = [
  event('message_start', { type: 'message_start' }),
  event('content_block_delta', { type: 'content_block_delta', delta: { type: 'text_delta', text: 'The core.' } }),
  event('message_stop', { type: 'message_stop' }),
].join('');
const OPENAI = `data: ${JSON.stringify({ choices: [{ delta: { content: 'The core.' }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`;
const stream = (body: string, provider: string) =>
  new Response(body, { headers: { 'content-type': 'text/event-stream', 'x-yuhd-provider': provider } });

async function all(parts: AsyncGenerator<FreePart>): Promise<FreePart[]> {
  const out: FreePart[] = [];
  for await (const part of parts) out.push(part);
  return out;
}

describe('freeStatus (free-reading spec §3)', () => {
  it('reads how many are open, when the next opens, and whether they rest', async () => {
    const { options } = server(() =>
      Response.json({ available: true, open: 2, next: '2026-12-24T12:00:00.000Z', paused: false, siteKey: 'key' }),
    );
    expect(await freeStatus(options)).toEqual({
      open: 2,
      next: '2026-12-24T12:00:00.000Z',
      paused: false,
      siteKey: 'key',
    });
  });

  it('gives nothing while free readings are switched off, or the server can’t be reached or answers oddly', async () => {
    const off = server(() => Response.json({ available: false, open: 0, next: null, paused: false })).options;
    const down = { base: BASE, fetch: () => Promise.reject(new TypeError('offline')) };
    const odd = server(() => new Response('<html>', { status: 500 })).options;
    expect([await freeStatus(off), await freeStatus(down), await freeStatus(odd)]).toEqual([null, null, null]);
  });
});

describe('askCode and verifyCode', () => {
  it('asks for a code with the email and Turnstile’s answer, and reads how long the slot is held', async () => {
    const { seen, options } = server(() => Response.json({ heldUntil: '2026-12-24T10:40:00.000Z' }));
    const answer = await askCode('ana@example.com', 'turnstile-token', options);
    expect([answer, seen[0]]).toEqual([
      { ok: true, value: { heldUntil: '2026-12-24T10:40:00.000Z' } },
      {
        url: 'https://yuhd.test/api/free/code',
        method: 'POST',
        body: { email: 'ana@example.com', turnstile: 'turnstile-token' },
      },
    ]);
  });

  it('reads a refusal’s kind and what it carries', async () => {
    const { options } = server(() =>
      Response.json({ kind: 'none-open', next: '2026-12-24T12:00:00.000Z' }, { status: 409 }),
    );
    expect(await askCode('ana@example.com', 't', options)).toEqual({
      ok: false,
      refusal: { kind: 'none-open', next: '2026-12-24T12:00:00.000Z' },
    });
  });

  it('says unreachable when the server can’t be reached, and unavailable for an answer that isn’t the API’s', async () => {
    const down = { base: BASE, fetch: () => Promise.reject(new TypeError('offline')) };
    const odd = server(() => new Response('<html>busy</html>', { status: 502 })).options;
    expect([await askCode('a@b.co', 't', down), await askCode('a@b.co', 't', odd)]).toEqual([
      { ok: false, refusal: { kind: 'unreachable' } },
      { ok: false, refusal: { kind: 'unavailable' } },
    ]);
  });

  it('verifies a code into the reading’s token, provider, model and when it closes', async () => {
    const token = {
      token: 't.sig',
      provider: 'anthropic',
      model: 'claude-opus-5-5',
      expires: '2026-12-31T10:30:00.000Z',
    };
    const { seen, options } = server(() => Response.json(token));
    expect([await verifyCode('ana@example.com', '123456', options), seen[0]?.body]).toEqual([
      { ok: true, value: token },
      { email: 'ana@example.com', code: '123456' },
    ]);
  });

  it('reads a wrong code’s tries left', async () => {
    const { options } = server(() => Response.json({ kind: 'wrong-code', triesLeft: 3 }, { status: 401 }));
    expect(await verifyCode('ana@example.com', '000000', options)).toEqual({
      ok: false,
      refusal: { kind: 'wrong-code', triesLeft: 3 },
    });
  });
});

describe('streamFree (spec §5: the provider’s stream, unchanged)', () => {
  it('reads Claude’s stream as an own-key reading’s is read, with the chart and token it was asked with', async () => {
    const { seen, options } = server(() => stream(CLAUDE, 'anthropic'));
    const parts = await all(streamFree('reading', { token: 't.sig', chart: CHART }, options));
    expect([parts, seen[0]?.url, seen[0]?.body]).toEqual([
      [
        { kind: 'text', text: 'The core.' },
        { kind: 'end', reason: 'done' },
      ] satisfies ReplyPart[],
      'https://yuhd.test/api/free/reading',
      { token: 't.sig', chart: CHART },
    ]);
  });

  it('reads OpenAI’s stream when the Worker names OpenAI as its writer', async () => {
    const { options } = server(() => stream(OPENAI, 'openai'));
    expect(await all(streamFree('reading', { token: 't', chart: CHART }, options))).toEqual([
      { kind: 'text', text: 'The core.' },
      { kind: 'end', reason: 'done' },
    ]);
  });

  it('gives the Worker’s refusal before any words as a refusal', async () => {
    const { options } = server(() => Response.json({ kind: 'failed' }, { status: 502 }));
    expect(await all(streamFree('reading', { token: 't', chart: CHART }, options))).toEqual([
      { kind: 'refusal', refusal: { kind: 'failed' } },
    ]);
  });

  it('asks a follow-up with the reading, the thread and the question', async () => {
    const { seen, options } = server(() => stream(CLAUDE, 'anthropic'));
    const ask = { token: 't', chart: CHART, reading: 'The core.', thread: [], question: 'And then?' };
    await all(streamFree('follow-up', ask, options));
    expect([seen[0]?.url, seen[0]?.body]).toEqual(['https://yuhd.test/api/free/follow-up', ask]);
  });

  it('ends as stopped when the visitor’s Stop calls it off, and as a problem when the server can’t be reached', async () => {
    const stop = new AbortController();
    stop.abort();
    const refuse = { base: BASE, fetch: () => Promise.reject(new DOMException('aborted', 'AbortError')) };
    const down = { base: BASE, fetch: () => Promise.reject(new TypeError('offline')) };
    expect([
      await all(streamFree('reading', { token: 't', chart: CHART }, { ...refuse, signal: stop.signal })),
      await all(streamFree('reading', { token: 't', chart: CHART }, down)),
    ]).toEqual([
      [{ kind: 'end', reason: 'stopped' }],
      [{ kind: 'problem', problem: { kind: 'unreachable', said: null } }],
    ]);
  });
});
```

`apps/web/src/lib/reading/free/words.test.ts` (new):

```ts
import { describe, expect, it } from 'vitest';
import {
  codeWords,
  followUpWords,
  freeModelName,
  freeProblemWords,
  openingTime,
  readingWords,
  statusLine,
  verifyWords,
} from './words.ts';

const NOW = new Date('2026-12-24T10:30:00Z');
const NY = 'America/New_York';

describe('the free path’s status (free-reading spec §2 step 1)', () => {
  it('says a free reading is open now while one is', () => {
    expect(statusLine({ open: 2, next: '2026-12-24T12:00:00.000Z', paused: false }, NOW, NY)).toBe(
      'A free reading is open now.',
    );
  });

  it('says when the next opens, in the visitor’s own time', () => {
    expect(statusLine({ open: 0, next: '2026-12-24T12:00:00.000Z', paused: false }, NOW, NY)).toBe(
      'The next opens at 7:00 am.',
    );
  });

  it('says tomorrow when the next opens on the visitor’s next day', () => {
    expect(openingTime('2026-12-25T06:00:00.000Z', new Date('2026-12-25T02:00:00Z'), 'Asia/Tokyo')).toBe('3:00 pm');
    expect(openingTime('2026-12-25T00:00:00.000Z', NOW, 'Asia/Tokyo')).toBe('tomorrow at 9:00 am');
  });

  it('says free readings are paused while both providers rest', () => {
    expect(statusLine({ open: 0, next: '2026-12-24T12:00:00.000Z', paused: true }, NOW, NY)).toBe(
      'Free readings are paused for now.',
    );
  });
});

describe('the words for a refusal', () => {
  it('words each code refusal, with when the next opens', () => {
    expect([
      codeWords({ kind: 'none-open', next: '2026-12-24T12:00:00.000Z' }, NOW, NY),
      codeWords({ kind: 'disposable' }, NOW, NY),
      codeWords({ kind: 'too-many' }, NOW, NY),
      codeWords({ kind: 'unreachable' }, NOW, NY),
    ]).toEqual([
      'None is open just now. The next opens at 7:00 am.',
      'That address looks like a throwaway one. Use one you’ll keep.',
      'That’s as many codes as this address, or this connection, can ask for today. Try again tomorrow.',
      'Can’t reach yuhd’s server. Check your connection and try again.',
    ]);
  });

  it('words a wrong code with its tries left, and a lapsed one as a typo in the address may make it', () => {
    expect([
      verifyWords({ kind: 'wrong-code', triesLeft: 3 }),
      verifyWords({ kind: 'wrong-code', triesLeft: 1 }),
      verifyWords({ kind: 'wrong-code', triesLeft: 0 }),
      verifyWords({ kind: 'lapsed' }),
    ]).toEqual([
      'That isn’t the code. 3 tries left.',
      'That isn’t the code. 1 try left.',
      'That isn’t the code, five times now, so the reading it held is let go. This address can ask again tomorrow.',
      'No code is waiting for that address, or it has lapsed. If the address has a typo, use another address.',
    ]);
  });

  it('words a reading that couldn’t start, saying when it can be tried again', () => {
    expect([
      readingWords({ kind: 'failed' }),
      readingWords({ kind: 'paused' }),
      readingWords({ kind: 'written' }),
    ]).toEqual([
      'The reading couldn’t start. Try again: it stays held for you for 10 minutes.',
      'Free readings were paused before it could start, so none was used. Ask for a new code in an hour, or copy the prompt.',
      'This free reading has already been written.',
    ]);
  });

  it('words a follow-up’s refusal', () => {
    expect([followUpWords({ kind: 'no-more' }), followUpWords({ kind: 'expired' })]).toEqual([
      'That was this reading’s last question.',
      'Questions about a free reading close 7 days after it was written.',
    ]);
  });
});

describe('freeProblemWords', () => {
  it('names yuhd’s server when it can’t be reached, and the provider for its own trouble', () => {
    expect([
      freeProblemWords({ kind: 'unreachable', said: null }, 'anthropic'),
      freeProblemWords({ kind: 'unavailable', said: null }, 'openai'),
      freeProblemWords({ kind: 'other', said: 'Overloaded' }, 'anthropic'),
    ]).toEqual([
      'Can’t reach yuhd’s server. Check your connection and try again.',
      'OpenAI couldn’t go on just now.',
      'Anthropic couldn’t go on. It said: “Overloaded”',
    ]);
  });
});

describe('freeModelName', () => {
  it('names a model as its provider does, and by its ID where the site doesn’t know its name', () => {
    expect([freeModelName('anthropic', 'claude-opus-5-5'), freeModelName('openai', 'gpt-6.2-sol')]).toEqual([
      'Claude Opus 5.5',
      'gpt-6.2-sol',
    ]);
  });
});
```

`apps/web/worker/free/config.test.ts` (change):

```diff
diff --git a/apps/web/worker/free/config.test.ts b/apps/web/worker/free/config.test.ts
--- a/apps/web/worker/free/config.test.ts
+++ b/apps/web/worker/free/config.test.ts
@@ -15,6 +15,7 @@ describe('freeConfig', () => {
       emailFrom: 'yuhd <code@yuhd.com>',
       resendBase: 'https://api.resend.com',
       turnstileBase: 'https://challenges.cloudflare.com',
+      turnstileSiteKey: '',
     });
   });
```

`apps/web/worker/free/reading.test.ts` (change):

```diff
diff --git a/apps/web/worker/free/reading.test.ts b/apps/web/worker/free/reading.test.ts
--- a/apps/web/worker/free/reading.test.ts
+++ b/apps/web/worker/free/reading.test.ts
@@ -163,7 +163,7 @@ describe('POST reading (spec §3, §5)', () => {
     expect([response.status, await response.json(), await (await h.call('status')).json()]).toEqual([
       503,
       { kind: 'paused' },
-      { available: true, open: 0, next: '2026-12-24T12:00:00.000Z', paused: true },
+      { available: true, open: 0, next: '2026-12-24T12:00:00.000Z', paused: true, siteKey: '1x00000000000000000000AA' },
     ]);
     h.advance(60 * MIN);
     expect(await openNow(h)).toBe(4);
```

`apps/web/worker/free/sign-in.test.ts` (change):

```diff
diff --git a/apps/web/worker/free/sign-in.test.ts b/apps/web/worker/free/sign-in.test.ts
--- a/apps/web/worker/free/sign-in.test.ts
+++ b/apps/web/worker/free/sign-in.test.ts
@@ -29,6 +29,7 @@ describe('GET status (spec §3)', () => {
       open: 4,
       next: '2026-12-24T12:00:00.000Z',
       paused: false,
+      siteKey: '1x00000000000000000000AA',
     });
   });
```

`apps/web/worker/free/testing.ts` (change):

```diff
diff --git a/apps/web/worker/free/testing.ts b/apps/web/worker/free/testing.ts
--- a/apps/web/worker/free/testing.ts
+++ b/apps/web/worker/free/testing.ts
@@ -76,6 +76,8 @@ export function freeHarness(options: HarnessOptions = {}) {
   const config = freeConfig({
     FREE_ENABLED: options.enabled === false ? 'false' : 'true',
     FREE_OPENAI_MODEL: options.openaiModel ?? '',
+    // Cloudflare's always-passing test site key.
+    TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
   });
   const ledger = new Ledger(memorySql(), {
     perDay: config.perDay,
```

`apps/web/worker/index.test.ts` (change):

```diff
diff --git a/apps/web/worker/index.test.ts b/apps/web/worker/index.test.ts
--- a/apps/web/worker/index.test.ts
+++ b/apps/web/worker/index.test.ts
@@ -39,6 +39,22 @@ describe('the free-reading API (free-reading spec §3)', () => {
     );
   });
 
+  it('fails with the problem named when free readings are switched on without Turnstile’s site key', async () => {
+    const { env } = fakeEnv();
+    const secrets = {
+      ANTHROPIC_API_KEY: 'a',
+      OPENAI_API_KEY: 'o',
+      TURNSTILE_SECRET: 't',
+      RESEND_API_KEY: 'r',
+      FREE_TOKEN_SECRET: 's',
+      FREE_EMAIL_PEPPER: 'p',
+    };
+    const on = { ...env, ...secrets, FREE_ENABLED: 'true', FREE_LEDGER: {} as NonNullable<Env['FREE_LEDGER']> };
+    await expect(handle(new Request('https://yuhd.com/api/free/status'), on)).rejects.toThrow(
+      'free readings need TURNSTILE_SITE_KEY',
+    );
+  });
+
   it('still answers the old site’s other API paths as gone', async () => {
     const { env } = fakeEnv();
     expect((await handle(navigate('/api/chat'), env)).status).toBe(410);
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run src/lib/reading/free worker`
Expected: FAIL, `4 failed | 160 passed (164)`, and `api.test.ts` and `words.test.ts` fail to import their missing modules (6 of 12 files failed): the config's defaults, the missing site key's error, and the two status answers that now carry `siteKey`.

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/free/api.ts` (new):

```ts
import { isRecord, type ReplyPart } from '../own-key/adapter.ts';
import { anthropic } from '../own-key/anthropic.ts';
import { openai } from '../own-key/openai.ts';
import type { Fetcher } from '../own-key/reply.ts';
import { sseEvents } from '../own-key/sse.ts';
import type { PromptInput } from '../prompt.ts';
import type { ThreadTurn } from '../record.ts';

/** The providers that write free readings (free-reading spec §1.1): the Worker says which writes each. */
export type FreeProvider = 'anthropic' | 'openai';
/** Free readings as `GET /api/free/status` says they stand (spec §3), with Turnstile's public site key. */
export type FreeStatus = { open: number; next: string | null; paused: boolean; siteKey: string };
/**
 * A refusal, by the kind the Worker gives (spec §3), with what some kinds carry; `unreachable` is the page's own, for a
 * server it couldn't reach, and `unavailable` stands for an answer that isn't the API's.
 */
export type FreeRefusal = { kind: string; next?: string; triesLeft?: number };
/** A verified code's reading: its token, the provider and model that write it, and when its questions close. */
export type FreeToken = { token: string; provider: FreeProvider; model: string; expires: string };
export type FreeAnswer<T> = { ok: true; value: T } | { ok: false; refusal: FreeRefusal };
/** A part of a free reading's stream: the provider's own, or the Worker's refusal before it began. */
export type FreePart = ReplyPart | { kind: 'refusal'; refusal: FreeRefusal };
/** How the API is reached: the browser's fetch and the page's own origin, or stand-ins in tests. */
export type FreeOptions = { fetch?: Fetcher; signal?: AbortSignal; base?: string };
/** A free reading asked for: its token, and the chart data the Worker builds its prompt from (spec §3). */
export type ReadingAsk = { token: string; chart: PromptInput };
export type FollowUpAsk = ReadingAsk & { reading: string; thread: readonly ThreadTurn[]; question: string };

const UNAVAILABLE = { ok: false, refusal: { kind: 'unavailable' } } as const;

const fetcherOf = (options: FreeOptions): Fetcher => options.fetch ?? ((request, init) => fetch(request, init));
const urlOf = (path: string, options: FreeOptions): string => `${options.base ?? location.origin}/api/free/${path}`;
const initOf = (options: FreeOptions): RequestInit => (options.signal ? { signal: options.signal } : {});

function post(path: string, body: unknown, options: FreeOptions): Request {
  return new Request(urlOf(path, options), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** The refusal an answer carries; one that isn't the API's own (a proxy's page, the Worker's error) is `unavailable`. */
async function refusalOf(response: Response): Promise<FreeRefusal> {
  const body: unknown = await response.json().catch(() => null);
  if (!isRecord(body) || typeof body['kind'] !== 'string') return { kind: 'unavailable' };
  return {
    kind: body['kind'],
    ...(typeof body['next'] === 'string' ? { next: body['next'] } : {}),
    ...(typeof body['triesLeft'] === 'number' ? { triesLeft: body['triesLeft'] } : {}),
  };
}

/** Free readings' status; null while they are switched off, or the server can't be reached (spec §2 step 1). */
export async function freeStatus(options: FreeOptions = {}): Promise<FreeStatus | null> {
  try {
    const response = await fetcherOf(options)(new Request(urlOf('status', options)), initOf(options));
    const body: unknown = response.ok ? await response.json() : null;
    if (!isRecord(body) || body['available'] !== true || typeof body['open'] !== 'number') return null;
    const { siteKey } = body;
    if (typeof siteKey !== 'string' || siteKey === '') return null;
    return {
      open: body['open'],
      next: typeof body['next'] === 'string' ? body['next'] : null,
      paused: body['paused'] === true,
      siteKey,
    };
  } catch {
    return null;
  }
}

async function asked(path: string, body: unknown, options: FreeOptions): Promise<FreeAnswer<unknown>> {
  let response: Response;
  try {
    response = await fetcherOf(options)(post(path, body, options), initOf(options));
  } catch {
    return { ok: false, refusal: { kind: 'unreachable' } };
  }
  if (!response.ok) return { ok: false, refusal: await refusalOf(response) };
  const value: unknown = await response.json().catch(() => null);
  return value === null ? UNAVAILABLE : { ok: true, value };
}

/** Asks for a code for the email, past Turnstile's check; gives how long the slot is held (spec §2 step 2). */
export async function askCode(
  email: string,
  turnstile: string,
  options: FreeOptions = {},
): Promise<FreeAnswer<{ heldUntil: string }>> {
  const answer = await asked('code', { email, turnstile }, options);
  if (!answer.ok) return answer;
  const { value } = answer;
  return isRecord(value) && typeof value['heldUntil'] === 'string'
    ? { ok: true, value: { heldUntil: value['heldUntil'] } }
    : UNAVAILABLE;
}

/** Checks the code the email was sent; gives the free reading's token (spec §2 step 3). */
export async function verifyCode(
  email: string,
  code: string,
  options: FreeOptions = {},
): Promise<FreeAnswer<FreeToken>> {
  const answer = await asked('verify', { email, code }, options);
  if (!answer.ok) return answer;
  const { value } = answer;
  if (!isRecord(value)) return UNAVAILABLE;
  const { token, provider, model, expires } = value;
  const shaped =
    typeof token === 'string' &&
    (provider === 'anthropic' || provider === 'openai') &&
    typeof model === 'string' &&
    typeof expires === 'string';
  return shaped ? { ok: true, value: { token, provider, model, expires } } : UNAVAILABLE;
}

/**
 * Asks the Worker for a free reading or a follow-up and streams its parts as an own-key reply's are read (spec §5),
 * with the provider the Worker names: a refusal before the stream is the Worker's, a fetch that fails is the server
 * out of reach, a stream that breaks partway keeps its words, and the visitor's Stop ends it as stopped.
 */
export async function* streamFree(
  path: 'reading' | 'follow-up',
  ask: ReadingAsk | FollowUpAsk,
  options: FreeOptions = {},
): AsyncGenerator<FreePart> {
  const { signal } = options;
  let response: Response;
  try {
    response = await fetcherOf(options)(post(path, ask, options), initOf(options));
  } catch {
    yield signal?.aborted
      ? { kind: 'end', reason: 'stopped' }
      : { kind: 'problem', problem: { kind: 'unreachable', said: null } };
    return;
  }
  if (!response.ok || !response.body) {
    yield signal?.aborted
      ? { kind: 'end', reason: 'stopped' }
      : { kind: 'refusal', refusal: await refusalOf(response) };
    return;
  }
  const adapter = response.headers.get('X-Yuhd-Provider') === 'openai' ? openai : anthropic;
  try {
    for await (const part of adapter.replyParts(sseEvents(response.body))) yield part;
  } catch {
    yield { kind: 'end', reason: signal?.aborted ? 'stopped' : 'dropped' };
  }
}
```

`apps/web/src/lib/reading/free/words.ts` (new):

```ts
import { localDate } from '../menu.ts';
import { modelName, presetById } from '../own-key/presets.ts';
import type { Problem } from '../own-key/problems.ts';
import type { FreeProvider, FreeRefusal, FreeStatus } from './api.ts';

const UNREACHABLE = 'Can’t reach yuhd’s server. Check your connection and try again.';
const NOT_NOW = 'Free readings aren’t available just now. Copy the prompt instead.';

/** A provider as the free path names it. */
export const providerName = (provider: FreeProvider): string => (provider === 'openai' ? 'OpenAI' : 'Anthropic');

/** A free reading's model as its provider names it, where the site knows the name: "Claude Opus 5.5". */
export function freeModelName(provider: string, model: string): string {
  const preset = presetById(provider);
  return preset ? modelName(preset, model) : model;
}

/** When a slot opens, in the visitor's own time: "7:00 am", or "tomorrow at 9:00 am" when it falls on their next day. */
export function openingTime(iso: string, now: Date, timeZone: string): string {
  const at = new Date(iso);
  const time = at
    .toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone })
    .replace(/\s/g, ' ')
    .toLowerCase();
  return localDate(at, timeZone) === localDate(now, timeZone) ? time : `tomorrow at ${time}`;
}

/** The free path's live status (free-reading spec §2 step 1). */
export function statusLine(status: Omit<FreeStatus, 'siteKey'>, now: Date, timeZone: string): string {
  if (status.paused) return 'Free readings are paused for now.';
  if (status.open > 0) return 'A free reading is open now.';
  return status.next ? `The next opens at ${openingTime(status.next, now, timeZone)}.` : NOT_NOW;
}

/** A code request's refusal (spec §3). */
export function codeWords(refusal: FreeRefusal, now: Date, timeZone: string): string {
  switch (refusal.kind) {
    case 'none-open':
      return refusal.next
        ? `None is open just now. The next opens at ${openingTime(refusal.next, now, timeZone)}.`
        : 'None is open just now.';
    case 'email':
      return 'That doesn’t look like an email address. Check it and try again.';
    case 'disposable':
      return 'That address looks like a throwaway one. Use one you’ll keep.';
    case 'check':
      return 'The check that keeps robots out didn’t pass. Try again.';
    case 'too-many':
      return 'That’s as many codes as this address, or this connection, can ask for today. Try again tomorrow.';
    case 'paused':
      return 'Free readings are paused for now. Try again in an hour, or copy the prompt.';
    case 'send':
      return 'The code couldn’t be sent to that address. Check it and try again.';
    case 'unreachable':
      return UNREACHABLE;
    default:
      return NOT_NOW;
  }
}

/** A code's check refused (spec §3); `lapsed` is also an address no code waits for, as a typo makes. */
export function verifyWords(refusal: FreeRefusal): string {
  switch (refusal.kind) {
    case 'wrong-code': {
      const left = refusal.triesLeft ?? 0;
      return left > 0
        ? `That isn’t the code. ${left} ${left === 1 ? 'try' : 'tries'} left.`
        : 'That isn’t the code, five times now, so the reading it held is let go. This address can ask again tomorrow.';
    }
    case 'lapsed':
      // One hold a day per address: a lapsed code can't be asked for again today, so the typo is the way on.
      return 'No code is waiting for that address, or it has lapsed. If the address has a typo, use another address.';
    case 'unreachable':
      return UNREACHABLE;
    default:
      return NOT_NOW;
  }
}

/** A free reading that didn't start (spec §2 step 6): whether it can be tried again, and how. */
export function readingWords(refusal: FreeRefusal): string {
  switch (refusal.kind) {
    case 'failed':
      return 'The reading couldn’t start. Try again: it stays held for you for 10 minutes.';
    case 'paused':
      return 'Free readings were paused before it could start, so none was used. Ask for a new code in an hour, or copy the prompt.';
    case 'writing':
      return 'This free reading is being written in another tab or window.';
    case 'written':
      return 'This free reading has already been written.';
    case 'token':
    case 'expired':
      return 'This free reading’s hold has run out. Ask for a new code.';
    case 'chart':
      return 'Your chart couldn’t be read for a free reading. Copy the prompt instead.';
    case 'unreachable':
      return `${UNREACHABLE} It stays held for you for 10 minutes.`;
    default:
      return NOT_NOW;
  }
}

/** A follow-up refused before its answer began (spec §2 step 5). */
export function followUpWords(refusal: FreeRefusal): string {
  switch (refusal.kind) {
    case 'no-more':
      return 'That was this reading’s last question.';
    case 'token':
    case 'expired':
      return 'Questions about a free reading close 7 days after it was written.';
    case 'chart':
      return 'This reading’s chart isn’t on this device as it was written, so it can’t be asked about here.';
    case 'paused':
      return 'Free readings are paused for now, so it can’t answer. Ask again in an hour.';
    case 'failed':
      return 'The answer couldn’t start. Ask again.';
    case 'unreachable':
      return UNREACHABLE;
    default:
      return 'Questions about free readings can’t be asked just now.';
  }
}

/** A problem while a free reading or answer was written: the server out of reach, or the provider's own trouble. */
export function freeProblemWords(problem: Problem, provider: FreeProvider): string {
  const name = providerName(provider);
  if (problem.kind === 'unreachable') return UNREACHABLE;
  if (problem.kind === 'unavailable' || problem.kind === 'limit') return `${name} couldn’t go on just now.`;
  return problem.said ? `${name} couldn’t go on. It said: “${problem.said}”` : `${name} couldn’t go on.`;
}
```

`apps/web/worker/free/config.ts` (change):

```diff
diff --git a/apps/web/worker/free/config.ts b/apps/web/worker/free/config.ts
--- a/apps/web/worker/free/config.ts
+++ b/apps/web/worker/free/config.ts
@@ -13,6 +13,8 @@ export type FreeConfig = {
   emailFrom: string;
   resendBase: string;
   turnstileBase: string;
+  /** Turnstile's site key: public, given to the page with the status, so the page needs no rebuild (spec §7). */
+  turnstileSiteKey: string;
 };
 
 /** The Worker's free-reading variables, as wrangler.jsonc and the dashboard give them: every value a string. */
@@ -28,6 +30,7 @@ export type FreeVars = {
   OPENAI_BASE?: string;
   RESEND_BASE?: string;
   TURNSTILE_BASE?: string;
+  TURNSTILE_SITE_KEY?: string;
 };
 
 /** The Worker's free-reading secrets (spec §7), set with `wrangler secret put`. */
@@ -78,6 +81,7 @@ export function freeConfig(vars: FreeVars): FreeConfig {
     emailFrom: vars.FREE_EMAIL_FROM || 'yuhd <code@yuhd.com>',
     resendBase: vars.RESEND_BASE || 'https://api.resend.com',
     turnstileBase: vars.TURNSTILE_BASE || 'https://challenges.cloudflare.com',
+    turnstileSiteKey: vars.TURNSTILE_SITE_KEY || '',
   };
 }
```

`apps/web/worker/free/routes.ts` (change):

```diff
diff --git a/apps/web/worker/free/routes.ts b/apps/web/worker/free/routes.ts
--- a/apps/web/worker/free/routes.ts
+++ b/apps/web/worker/free/routes.ts
@@ -144,7 +144,8 @@ async function noteSent(deps: FreeDeps, key: string, to: string, recent: Recent)
 async function status(deps: FreeDeps): Promise<Response> {
   if (!deps.config.enabled || !deps.secrets) return json(200, { available: false, open: 0, next: null, paused: false });
   const now = await deps.ledger.status(deps.now());
-  return json(200, { available: true, open: now.open, next: iso(now.next), paused: now.paused });
+  const { turnstileSiteKey: siteKey } = deps.config;
+  return json(200, { available: true, open: now.open, next: iso(now.next), paused: now.paused, siteKey });
 }
 
 async function code(request: Request, deps: FreeDeps, secrets: FreeSecrets): Promise<Response> {
```

`apps/web/worker/index.ts` (change):

```diff
diff --git a/apps/web/worker/index.ts b/apps/web/worker/index.ts
--- a/apps/web/worker/index.ts
+++ b/apps/web/worker/index.ts
@@ -29,6 +29,8 @@ function freeDeps(env: Env, context: Context | undefined): FreeDeps {
   const config = freeConfig(env);
   if (config.enabled && !env.FREE_LEDGER) throw new Error('free readings need the FREE_LEDGER Durable Object binding');
   const secrets = config.enabled ? freeSecrets(env) : null;
+  if (config.enabled && !config.turnstileSiteKey)
+    throw new Error("free readings need TURNSTILE_SITE_KEY, Turnstile's site key");
   const ledger: LedgerApi =
     config.enabled && env.FREE_LEDGER ? env.FREE_LEDGER.get(env.FREE_LEDGER.idFromName('free-ledger')) : NO_LEDGER;
   return {
```

`apps/web/wrangler.jsonc` (change):

```diff
diff --git a/apps/web/wrangler.jsonc b/apps/web/wrangler.jsonc
--- a/apps/web/wrangler.jsonc
+++ b/apps/web/wrangler.jsonc
@@ -19,5 +19,5 @@
   // off until the operator's setup is done (§10). Secrets are set with wrangler secret put, never here.
   "durable_objects": { "bindings": [{ "name": "FREE_LEDGER", "class_name": "FreeLedger" }] },
   "exports": { "FreeLedger": { "type": "durable-object", "storage": "sqlite" } },
-  "vars": { "FREE_ENABLED": "false" }
+  "vars": { "FREE_ENABLED": "false", "TURNSTILE_SITE_KEY": "" }
 }
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run src/lib/reading/free worker`
Expected: PASS, `12 passed (12)` files, `186 passed (186)`.

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web
git commit -m "feat(web): the page's client for free readings, and Turnstile's site key in the status" -m "The free API's status, code, verify and streamed reading and follow-up, read with the own-key adapters, and each refusal's words. The Worker gives Turnstile's public site key with its status, so switching free readings on needs no rebuild." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: The free path: status, email, Turnstile, code

**Files:**
- Test: `apps/web/src/components/reading/FreePath.browser.test.ts`
- Create: `apps/web/src/components/reading/FreePath.svelte`
- Create: `apps/web/src/lib/reading/free/turnstile.ts`

**Interfaces:**
- Consumes: Task 2's `FreeStatus`, `FreeToken`, `FreeAnswer`, `statusLine`, `codeWords`, `verifyWords`, `openingTime`.
- Produces: `src/lib/reading/free/turnstile.ts`: `TURNSTILE_SCRIPT`, `type Check = { answer(): Promise<string>; renew(): void; remove(): void }`, `turnstileCheck(into: HTMLElement, siteKey: string): Promise<Check>`. `src/components/reading/FreePath.svelte` with props `status`, `ready`, `quiet?`, `held: FreeToken | null`, `problem: string | null`, `askCode`, `verifyCode`, `check(into, siteKey)`, `onactive(active)`, `onverified(token)`, `onwrite()`, `now`, `timeZone`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/FreePath.browser.test.ts` (new):

```ts
import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { FreeAnswer, FreeStatus, FreeToken } from '../../lib/reading/free/api';
import type { Check } from '../../lib/reading/free/turnstile';
import FreePath from './FreePath.svelte';

const OPEN: FreeStatus = { open: 2, next: '2026-12-24T12:00:00.000Z', paused: false, siteKey: 'site-key' };
const TOKEN: FreeToken = {
  token: 't.sig',
  provider: 'anthropic',
  model: 'claude-opus-5-5',
  expires: '2026-12-31T10:30:00.000Z',
};
const HELD: FreeAnswer<{ heldUntil: string }> = { ok: true, value: { heldUntil: '2026-12-24T10:40:00.000Z' } };

type Options = {
  status?: FreeStatus;
  held?: FreeToken | null;
  problem?: string | null;
  code?: FreeAnswer<{ heldUntil: string }>[];
  verify?: FreeAnswer<FreeToken>;
  checkFails?: boolean;
};

/** The free path with stand-ins for the API and Turnstile: what each was asked is kept. */
async function path(options: Options = {}) {
  const asked: { email: string; turnstile: string }[] = [];
  const codes = [...(options.code ?? [HELD])];
  const askCode = vi.fn(async (email: string, turnstile: string) => {
    asked.push({ email, turnstile });
    return codes.shift() ?? HELD;
  });
  const verifyCode = vi.fn(async () => options.verify ?? ({ ok: true, value: TOKEN } as const));
  let answers = 0;
  const renew = vi.fn(() => {
    answers += 1;
  });
  const check = vi.fn(
    async (_into: HTMLElement, siteKey: string): Promise<Check> => ({
      answer: () =>
        options.checkFails ? Promise.reject(new Error('turnstile')) : Promise.resolve(`${siteKey}-answer-${answers}`),
      renew,
      remove: () => {},
    }),
  );
  const onverified = vi.fn();
  const onwrite = vi.fn();
  const onactive = vi.fn();
  const view = await render(FreePath, {
    status: options.status ?? OPEN,
    ready: true,
    held: options.held ?? null,
    problem: options.problem ?? null,
    askCode,
    verifyCode,
    check,
    onactive,
    onverified,
    onwrite,
    now: () => new Date('2026-12-24T10:30:00Z'),
    timeZone: 'America/New_York',
  });
  return { view, asked, askCode, verifyCode, check, renew, onverified, onwrite, onactive };
}

describe('the free path (free-reading spec §2)', () => {
  it('offers a free reading while one is open, saying so', async () => {
    await path();
    await expect.element(page.getByText('Or have it written here, free')).toBeVisible();
    await expect.element(page.getByText('A free reading is open now.')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Ask for a free reading' })).toBeEnabled();
  });

  it('says when the next opens while none is, with nothing to ask for yet', async () => {
    await path({ status: { ...OPEN, open: 0 } });
    await expect.element(page.getByText('The next opens at 7:00 am.')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Ask for a free reading' })).not.toBeInTheDocument();
  });

  it('says free readings are paused while both providers rest', async () => {
    await path({ status: { ...OPEN, open: 0, paused: true } });
    await expect.element(page.getByText('Free readings are paused for now.')).toBeVisible();
  });

  it('loads Turnstile only once the visitor asks, with the site key the status gave', async () => {
    const { check, onactive } = await path();
    expect(check).not.toHaveBeenCalled();
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await expect.element(page.getByLabelText('Your email')).toBeVisible();
    expect([check.mock.calls[0]?.[1], onactive.mock.calls.at(-1)]).toEqual(['site-key', [true]]);
  });

  it('says what passes through the server, who writes the reading, and what is kept', async () => {
    await path();
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await expect
      .element(
        page.getByText(
          'Your chart passes through our server to Anthropic or OpenAI, which writes the reading under its API terms, and isn’t kept. We keep a hashed email and the date.',
        ),
      )
      .toBeVisible();
  });

  it('sends a code with Turnstile’s answer, then asks for the code, saying it holds a reading only if the address can have one', async () => {
    const { asked } = await path();
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@example.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await expect
      .element(
        page.getByText(
          'If this address can have a free reading, a code is on its way to ana@example.com, holding one for you until 5:40 am. If it had one in the last 30 days, the email says when its next opens.',
        ),
      )
      .toBeVisible();
    await expect.element(page.getByLabelText('The code')).toHaveFocus();
    expect(asked).toEqual([{ email: 'ana@example.com', turnstile: 'site-key-answer-0' }]);
  });

  it('asks Turnstile for a fresh answer after each code, as each answer is good once', async () => {
    const { asked, renew } = await path({ code: [{ ok: false, refusal: { kind: 'send' } }, HELD] });
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@example.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await expect
      .element(page.getByText('The code couldn’t be sent to that address. Check it and try again.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await expect.element(page.getByLabelText('The code')).toBeVisible();
    expect([renew.mock.calls.length, asked.map((a) => a.turnstile)]).toEqual([
      2,
      ['site-key-answer-0', 'site-key-answer-1'],
    ]);
  });

  it('words a code refusal under the button that asked', async () => {
    await path({ code: [{ ok: false, refusal: { kind: 'disposable' } }] });
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@mailinator.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('That address looks like a throwaway one. Use one you’ll keep.');
  });

  it('says when Turnstile’s check couldn’t run, sending nothing', async () => {
    const { askCode } = await path({ checkFails: true });
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@example.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('The check that keeps robots out couldn’t run. Try again.');
    expect(askCode).not.toHaveBeenCalled();
  });

  it('checks the code with the address it was sent to, and hands the verified reading to the page', async () => {
    const { verifyCode, onverified } = await path();
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@example.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await page.getByLabelText('The code').fill('123456');
    await page.getByRole('button', { name: 'Write my reading' }).click();
    await vi.waitFor(() => expect(onverified).toHaveBeenCalledWith(TOKEN));
    expect(verifyCode).toHaveBeenCalledWith('ana@example.com', '123456');
  });

  it('words a wrong code with its tries left', async () => {
    await path({ verify: { ok: false, refusal: { kind: 'wrong-code', triesLeft: 4 } } });
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@example.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await page.getByLabelText('The code').fill('000000');
    await page.getByRole('button', { name: 'Write my reading' }).click();
    await expect.element(page.getByRole('alert')).toHaveTextContent('That isn’t the code. 4 tries left.');
  });

  it('lets the visitor go back to use another address', async () => {
    await path();
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@exmaple.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await page.getByRole('button', { name: 'Use another address' }).click();
    await expect.element(page.getByLabelText('Your email')).toHaveValue('ana@exmaple.com');
  });

  it('offers to write a held reading again after it couldn’t start, with why', async () => {
    const { onwrite } = await path({
      held: TOKEN,
      problem: 'The reading couldn’t start. Try again: it stays held for you for 10 minutes.',
    });
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('The reading couldn’t start. Try again: it stays held for you for 10 minutes.');
    await page.getByRole('button', { name: 'Write it again' }).click();
    expect(onwrite).toHaveBeenCalled();
  });

  it('can be used by keyboard alone, from asking to the code', async () => {
    await path();
    page.getByRole('button', { name: 'Ask for a free reading' }).element().focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByLabelText('Your email')).toHaveFocus();
    await userEvent.keyboard('ana@example.com{Enter}');
    await expect.element(page.getByLabelText('The code')).toHaveFocus();
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/FreePath.browser.test.ts`
Expected: FAIL: both browsers fail to import the test file (`Importing a module script failed`): `FreePath.svelte` and `turnstile.ts` don't exist yet.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/FreePath.svelte` (new):

```svelte
<script lang="ts">
import { onDestroy, tick } from 'svelte';
import type { FreeAnswer, FreeStatus, FreeToken } from '../../lib/reading/free/api';
import type { Check } from '../../lib/reading/free/turnstile';
import { codeWords, openingTime, statusLine, verifyWords } from '../../lib/reading/free/words';

/**
 * "Or have it written here, free" (free-reading spec §2, §8): its live status; opened, what passes through the server,
 * the email with Turnstile's check, then the code. A verified code hands the reading to the page, which writes it at
 * once; one that couldn't start comes back held, to be written again.
 */
type Props = {
  status: FreeStatus;
  /** The charts are worked out, so a reading can be written. */
  ready: boolean;
  /** Another action holds the view's one Ember (a pasted reading to keep, a key's models listed). */
  quiet?: boolean;
  /** A verified free reading that couldn't start, held for 10 minutes to be written again. */
  held: FreeToken | null;
  /** Why the last free reading didn't start, in words. */
  problem: string | null;
  askCode: (email: string, turnstile: string) => Promise<FreeAnswer<{ heldUntil: string }>>;
  verifyCode: (email: string, code: string) => Promise<FreeAnswer<FreeToken>>;
  /** Renders Turnstile's check into an element, loading it first: called only once the visitor opens the path. */
  check: (into: HTMLElement, siteKey: string) => Promise<Check>;
  /** The visitor opened the path, so its button takes the Ember and Copy prompt turns quiet (DESIGN.md). */
  onactive: (active: boolean) => void;
  onverified: (token: FreeToken) => void;
  /** Writes the held reading again. */
  onwrite: () => void;
  now: () => Date;
  timeZone: string;
};
let {
  status,
  ready,
  quiet = false,
  held,
  problem,
  askCode,
  verifyCode,
  check,
  onactive,
  onverified,
  onwrite,
  now,
  timeZone,
}: Props = $props();
const uid = $props.id();

const DATA_NOTE =
  'Your chart passes through our server to Anthropic or OpenAI, which writes the reading under its API terms, and isn’t kept. We keep a hashed email and the date.';
const CHECK_FAILED = 'The check that keeps robots out couldn’t run. Try again.';
const NOT_SIX = 'The code is the six digits in the email.';

let stage = $state<'closed' | 'email' | 'code'>('closed');
let email = $state('');
let code = $state('');
let heldUntil = $state('');
let busy = $state(false);
let said = $state<string | null>(null);
let again = $state(false);
let checkBox = $state<HTMLElement | null>(null);
let emailInput = $state<HTMLInputElement | null>(null);
let codeInput = $state<HTMLInputElement | null>(null);
let rendering: Promise<Check> | null = null;

const canAsk = $derived(!status.paused && status.open > 0);
const line = $derived(statusLine(status, now(), timeZone));

/** Turnstile's check, rendered once; one that couldn't load is tried again the next time it is needed. */
function turnstile(): Promise<Check> {
  if (!checkBox) return Promise.reject(new Error('no place for the check'));
  rendering ??= check(checkBox, status.siteKey).catch((error: unknown) => {
    rendering = null;
    throw error;
  });
  return rendering;
}

async function open(): Promise<void> {
  stage = 'email';
  onactive(true);
  await tick();
  emailInput?.focus();
  // The check starts as the visitor types, so its answer is usually ready by Send me a code.
  turnstile().catch(() => undefined);
}

/** Asks for a code with Turnstile's answer; each answer is good once, so the check renews after every request. */
async function sendCode(): Promise<boolean> {
  said = null;
  let checked: Check;
  let answer: string;
  try {
    checked = await turnstile();
    answer = await checked.answer();
  } catch {
    said = CHECK_FAILED;
    rendering?.then((c) => c.renew()).catch(() => undefined);
    return false;
  }
  const asked = await askCode(email.trim(), answer);
  checked.renew();
  if (!asked.ok) {
    said = codeWords(asked.refusal, now(), timeZone);
    return false;
  }
  heldUntil = asked.value.heldUntil;
  return true;
}

async function send(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  if (busy) return;
  busy = true;
  try {
    if (!(await sendCode())) return;
    stage = 'code';
    code = '';
    again = false;
    await tick();
    codeInput?.focus();
  } finally {
    busy = false;
  }
}

async function sendAgain(): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    again = await sendCode();
  } finally {
    busy = false;
  }
}

async function verify(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  if (busy) return;
  said = null;
  const digits = code.replace(/\s/g, '');
  if (!/^\d{6}$/.test(digits)) {
    said = NOT_SIX;
    codeInput?.focus();
    return;
  }
  busy = true;
  try {
    const verified = await verifyCode(email.trim(), digits);
    if (verified.ok) onverified(verified.value);
    else said = verifyWords(verified.refusal);
  } finally {
    busy = false;
  }
}

async function another(): Promise<void> {
  stage = 'email';
  said = null;
  await tick();
  emailInput?.focus();
}

onDestroy(() => {
  rendering?.then((c) => c.remove()).catch(() => undefined);
});
</script>

{#snippet arrow()}
  <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true">
    <path d="M1 7h16M12 2l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8"></path>
  </svg>
{/snippet}

<section class="path free" aria-labelledby="{uid}-free">
  <p class="label" id="{uid}-free">Or have it written here, free</p>
  {#if held}
    {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
    <div class="free-actions">
      <button type="button" class={quiet ? 'quiet' : 'go'} disabled={!ready} onclick={onwrite}>
        Write it again
        {#if !quiet}{@render arrow()}{/if}
      </button>
    </div>
  {:else}
    <p class="status">{line}</p>
    {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
    {#if stage === 'closed'}
      {#if canAsk}
        <button type="button" class="quiet ask" onclick={() => void open()}>Ask for a free reading</button>
      {/if}
    {:else}
      <p class="data-note">{DATA_NOTE}</p>
      {#if stage === 'email'}
        <form class="fields" onsubmit={send}>
          <label class="label" for="{uid}-email">Your email</label>
          <input
            id="{uid}-email"
            class="line"
            type="email"
            autocomplete="email"
            spellcheck="false"
            required
            aria-describedby="{uid}-email-note"
            bind:value={email}
            bind:this={emailInput}
          />
          <p class="note" id="{uid}-email-note">We’ll email a six-digit code. It holds a free reading for you for 10 minutes.</p>
          <div class="free-actions">
            <button type="submit" class={quiet ? 'quiet' : 'go'} disabled={busy}>
              Send me a code
              {#if !quiet}{@render arrow()}{/if}
            </button>
          </div>
          {#if said}<p class="problem" role="alert">{said}</p>{/if}
        </form>
      {:else}
        <p class="note" role="status">
          If this address can have a free reading, a code is on its way to {email.trim()}, holding one for you until
          {openingTime(heldUntil, now(), timeZone)}. If it had one in the last 30 days, the email says when its next
          opens.
        </p>
        <form class="fields" onsubmit={verify}>
          <label class="label" for="{uid}-code">The code</label>
          <input
            id="{uid}-code"
            class="line code"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="7"
            aria-invalid={said !== null}
            bind:value={code}
            bind:this={codeInput}
          />
          <div class="free-actions">
            <button type="submit" class={quiet ? 'quiet' : 'go'} disabled={busy || !ready}>
              Write my reading
              {#if !quiet}{@render arrow()}{/if}
            </button>
          </div>
          {#if said}<p class="problem" role="alert">{said}</p>{/if}
          {#if again}<p class="note" role="status">Another code is on its way.</p>{/if}
          <p class="more-codes">
            <button type="button" class="quiet" disabled={busy} onclick={() => void sendAgain()}>Send another code</button>
            <button type="button" class="quiet" onclick={() => void another()}>Use another address</button>
          </p>
        </form>
      {/if}
      <!-- Turnstile draws here, seen only when it wants the visitor's interaction; it stays for a second code. -->
      <div class="check" bind:this={checkBox}></div>
    {/if}
  {/if}
</section>

<style>
  .path {
    margin: 44px 0 0;
    padding-top: 22px;
    border-top: 1px solid rgb(241 234 217 / 0.1);
  }

  /* Every button here is drawn as words, but the Ember, which the site's style sheet draws (DESIGN.md). */
  button:not(:global(.go)) {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    cursor: pointer;
  }

  .label {
    display: block;
    margin: 0 0 12px;
    font: 600 15px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  .status {
    margin: 0 0 14px;
    font-size: 19px;
    color: var(--ink);
  }

  .data-note {
    max-width: 58ch;
    margin: 6px 0 22px;
    font-size: 16px;
    font-style: italic;
    color: var(--ink-3);
  }

  .note {
    max-width: 56ch;
    margin: 10px 0 0;
    font-size: 16px;
    font-style: italic;
    color: var(--ink-2);
  }

  .fields {
    margin-top: 6px;
  }

  .line {
    display: block;
    width: 100%;
    max-width: 30ch;
    padding: 6px 0;
    border: 0;
    border-bottom: 1px solid var(--ink-3);
    background: transparent;
    font: inherit;
    font-size: 19px;
    color: var(--ink);
    outline: none;
  }

  .line:focus {
    border-color: var(--arc);
  }

  .line[aria-invalid='true'] {
    border-color: var(--error);
  }

  .line.code {
    max-width: 9ch;
    letter-spacing: 0.24em;
    font-variant-numeric: tabular-nums;
  }

  .quiet {
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  button.quiet {
    font-size: 19px;
  }

  button.quiet:disabled {
    color: var(--ink-3);
    text-decoration-color: transparent;
    cursor: default;
  }

  .free-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px 26px;
    margin-top: 26px;
  }

  .more-codes {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 26px;
    margin: 22px 0 0;
  }

  .more-codes button.quiet {
    font-size: 17px;
    color: var(--ink-2);
  }

  .problem {
    max-width: 58ch;
    margin: 16px 0 0;
    font-size: 17px;
    line-height: 1.5;
    color: var(--error);
  }

  .check:not(:empty) {
    margin-top: 18px;
  }
</style>
```

`apps/web/src/lib/reading/free/turnstile.ts` (new):

```ts
/** Turnstile's script, rendered explicitly: it loads only when the visitor opens the free path (free-reading spec §6). */
export const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/** Turnstile's API, as much of it as the page uses (Cloudflare's explicit rendering). */
type TurnstileApi = {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  reset(widget: string): void;
  remove(widget: string): void;
};

/**
 * A check rendered in the page: its answer once Turnstile gives one, a fresh check for the next request (each answer
 * is good once), and its removal when the free path goes.
 */
export type Check = { answer(): Promise<string>; renew(): void; remove(): void };

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loading: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile did not start')));
    script.onerror = () => reject(new Error('Turnstile could not load'));
    document.head.append(script);
  }).catch((error: unknown) => {
    // A script that failed to load is asked for again the next time.
    loading = null;
    throw error;
  });
  return loading;
}

type Waiting = { promise: Promise<string>; resolve(answer: string): void; reject(error: Error): void };

function waiting(): Waiting {
  let resolve: (answer: string) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<string>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  // Nobody may be waiting yet when the check fails; whoever asks next is told.
  promise.catch(() => undefined);
  return { promise, resolve, reject };
}

/**
 * Renders Turnstile's check into `into`, seen only if Turnstile wants the visitor's interaction, and gives its answers
 * as they come. An answer that lapses is renewed by Turnstile itself.
 */
export async function turnstileCheck(into: HTMLElement, siteKey: string): Promise<Check> {
  const turnstile = await loadTurnstile();
  let current = waiting();
  const widget = turnstile.render(into, {
    sitekey: siteKey,
    appearance: 'interaction-only',
    theme: 'dark',
    callback: (answer: string) => current.resolve(answer),
    'error-callback': () => {
      current.reject(new Error('Turnstile could not check this visit'));
      return true;
    },
    'expired-callback': () => {
      current = waiting();
    },
  });
  return {
    answer: () => current.promise,
    renew: () => {
      current = waiting();
      turnstile.reset(widget);
    },
    remove: () => turnstile.remove(widget),
  };
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/FreePath.browser.test.ts`
Expected: PASS, `28 passed (28)` (14 in Chromium, 14 in WebKit).

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web
git commit -m "feat(web): the free path, asking for a code and checking it" -m "Or have it written here, free: its live status, the email with Turnstile's check loaded only once the visitor opens it, the code, and each refusal in words, with a held reading to write again." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: A free reading written into the book

**Files:**
- Modify: `apps/web/src/components/reading/Menu.svelte`
- Test: `apps/web/src/components/reading/ReadingPage.free.browser.test.ts`
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Test: `apps/web/src/lib/reading/own-key/writing.test.ts`
- Modify: `apps/web/src/lib/reading/own-key/writing.ts`
- Modify: `apps/web/src/lib/reading/session.ts`

**Interfaces:**
- Consumes: Tasks 2 and 3 (`freeStatus`, `askCode`, `verifyCode`, `streamFree`, `readingWords`, `freeProblemWords`, `freeModelName`, `providerName`, `turnstileCheck`, `FreePath`).
- Produces: `ReadingPage`'s `check?: (into, siteKey) => Promise<Check>` prop; inside it, `type Writer = { kind: 'own'; asked: WriteAsked } | { kind: 'free'; token: FreeToken }`, `Asking.writer` and `Asking.input: PromptInput` (in place of `Asking.asked`), `inputFor(owner, from, request): PromptInput`, `write(writer, request)`. `Menu`'s `free?: Snippet<[() => ReadingRequest]>` prop, drawn after Take it to a chat. `endedLine(reason, provider, where?, again = true)`. `ownKeyRecord`'s source takes `path: 'own-key' | 'free'`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/ReadingPage.free.browser.test.ts` (new):

```ts
import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT, fakeEngine, NOW, profileOf, storeWith } from '../../lib/chart/testing';
import type { Check } from '../../lib/reading/free/turnstile';
import { KeyRing } from '../../lib/reading/own-key/keys';
import { buildPrompt, type PromptInput } from '../../lib/reading/prompt';
import type { Profile, ProfileStore } from '../../lib/storage/profiles';
import ReadingPage from './ReadingPage.svelte';

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => {
      items.delete(key);
    },
    setItem: (key, value) => {
      items.set(key, String(value));
    },
  };
}

const READING = '# The Deer\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧. ';
const event = (name: string, data: unknown): string => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const words = (text: string): string =>
  event('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } });
const ENDED = `${event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } })}${event('message_stop', { type: 'message_stop' })}`;
const OPEN = { available: true, open: 2, next: '2026-12-18T15:00:00.000Z', paused: false, siteKey: 'site-key' };
const TOKEN = { token: 't.sig', provider: 'anthropic', model: 'claude-opus-5-5', expires: '2026-12-25T12:00:00.000Z' };

type Reply = { chunks?: string[]; holdOpen?: boolean; refuse?: { status: number; kind: string } };

/** A stand-in for the Worker's free API: its status, codes, and each reading streamed as `replies` give them in turn. */
function worker(options: { status?: unknown; replies?: Reply[] } = {}) {
  const asked: { path: string; body: unknown }[] = [];
  const replies = [...(options.replies ?? [{}])];
  const fetcher = async (request: Request, init?: RequestInit): Promise<Response> => {
    const path = new URL(request.url).pathname.replace(/^\/api\/free\//, '');
    asked.push({ path, body: request.method === 'POST' ? await request.clone().json() : null });
    if (path === 'status') return Response.json(options.status ?? OPEN);
    if (path === 'code') return Response.json({ heldUntil: '2026-12-18T12:10:00.000Z' });
    if (path === 'verify') return Response.json(TOKEN);
    const reply = replies.shift() ?? {};
    if (reply.refuse) return Response.json({ kind: reply.refuse.kind }, { status: reply.refuse.status });
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of reply.chunks ?? [words(READING), ENDED]) controller.enqueue(encoder.encode(chunk));
        if (!reply.holdOpen) controller.close();
        init?.signal?.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')));
      },
    });
    return new Response(body, { headers: { 'content-type': 'text/event-stream', 'x-yuhd-provider': 'anthropic' } });
  };
  return { fetcher, asked };
}

/** Turnstile, passed at once. */
const check = async (): Promise<Check> => ({
  answer: async () => 'turnstile-answer',
  renew: () => {},
  remove: () => {},
});

async function openPage(profile: Profile, fetcher: (request: Request, init?: RequestInit) => Promise<Response>) {
  const store: ProfileStore = await storeWith([profile]);
  await render(ReadingPage, {
    openStore: async () => store,
    engine: fakeEngine(),
    engineVersion: EXACT.engine.version,
    now: () => NOW,
    still: true,
    hash: () => `#${profile.id}`,
    search: () => '',
    afterLoad: async () => {},
    copyText: async () => {},
    printPage: vi.fn(),
    navigate: vi.fn(),
    download: vi.fn(),
    reload: vi.fn(),
    replaceHash: vi.fn(),
    timeZone: 'UTC',
    keys: new KeyRing(memoryStorage()),
    fetch: fetcher,
    check,
  });
  return { store };
}

const copyButton = () => page.getByRole('button', { name: 'Copy prompt' });

/** Asks for a free reading as a visitor does: the email, the code from it, then Write my reading. */
async function askFree(): Promise<void> {
  await expect.element(copyButton()).toBeEnabled();
  await page.getByRole('button', { name: 'Ask for a free reading' }).click();
  await page.getByLabelText('Your email').fill('ana@example.com');
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await page.getByLabelText('The code').fill('123456');
  await page.getByRole('button', { name: 'Write my reading' }).click();
}

describe('the reading page, written free (free-reading spec §2)', () => {
  it('offers the free path under Take it to a chat, above your own key, while free readings are on', async () => {
    await openPage(profileOf(EXACT), worker().fetcher);
    await expect.element(page.getByText('A free reading is open now.')).toBeVisible();
    const order = ['Take it to a chat', 'Or have it written here, free', 'Or write it with your own key'];
    const labels = [...document.querySelectorAll('#reading-page .label')].map((l) => l.textContent?.trim() ?? '');
    expect(labels.filter((label) => order.includes(label))).toEqual(order);
  });

  it('shows no free path while free readings are switched off', async () => {
    const free = worker({ status: { available: false, open: 0, next: null, paused: false } });
    await openPage(profileOf(EXACT), free.fetcher);
    await expect.element(copyButton()).toBeEnabled();
    await expect.element(page.getByText('Or have it written here, free')).not.toBeInTheDocument();
  });

  it('turns Copy prompt quiet once the free path is opened, Send me a code taking the Ember', async () => {
    await openPage(profileOf(EXACT), worker().fetcher);
    await expect.element(copyButton()).toBeEnabled();
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await expect.element(copyButton()).not.toHaveClass('go');
    await expect.element(page.getByRole('button', { name: 'Send me a code' })).toHaveClass('go');
  });

  it('writes the reading through the Worker from the chart data, and keeps it as a free reading by its model', async () => {
    const profile = profileOf(EXACT);
    const free = worker();
    const { store } = await openPage(profile, free.fetcher);
    await askFree();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
    const [kept] = (await store.readings(profile.id)).filter((r) => r.state === 'kept');
    const sent = free.asked.find((a) => a.path === 'reading')?.body as { token: string; chart: PromptInput };
    expect([kept?.source, kept?.text, sent.token, buildPrompt(sent.chart) === kept?.prompt]).toEqual([
      { path: 'free', provider: 'anthropic', model: 'claude-opus-5-5' },
      `${READING}`,
      't.sig',
      true,
    ]);
  });

  it('says the kept reading was written free, naming its model', async () => {
    await openPage(profileOf(EXACT), worker().fetcher);
    await askFree();
    await expect.element(page.getByText(/written free by Claude Opus 5\.5/)).toBeVisible();
  });

  it('names the model writing it, free, while it is written', async () => {
    await openPage(profileOf(EXACT), worker({ replies: [{ chunks: [words(READING)], holdOpen: true }] }).fetcher);
    await askFree();
    await expect.element(page.getByText('Being written by Claude Opus 5.5, free.')).toBeVisible();
  });

  it('goes back to the free path with the reading held when it couldn’t start, and writes it again', async () => {
    const profile = profileOf(EXACT);
    const free = worker({ replies: [{ refuse: { status: 502, kind: 'failed' } }, {}] });
    const { store } = await openPage(profile, free.fetcher);
    await askFree();
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('The reading couldn’t start. Try again: it stays held for you for 10 minutes.');
    await page.getByRole('button', { name: 'Write it again' }).click();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
    expect((await store.readings(profile.id)).filter((r) => r.state === 'kept')).toHaveLength(1);
  });

  it('says so, and holds nothing, when the reading was already written', async () => {
    await openPage(profileOf(EXACT), worker({ replies: [{ refuse: { status: 409, kind: 'written' } }] }).fetcher);
    await askFree();
    await expect.element(page.getByRole('alert')).toHaveTextContent('This free reading has already been written.');
    await expect.element(page.getByRole('button', { name: 'Write it again' })).not.toBeInTheDocument();
  });

  it('offers only to keep a free reading stopped partway, as one is written once', async () => {
    await openPage(profileOf(EXACT), worker({ replies: [{ chunks: [words(READING)], holdOpen: true }] }).fetcher);
    await askFree();
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect
      .element(
        page.getByText('Stopped early, partway through the core. Keep it as it is: a free reading is written once.'),
      )
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Keep it' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Write it again' })).not.toBeInTheDocument();
  });

  it('holds the reading to be tried again when the visitor stops before its first words', async () => {
    await openPage(profileOf(EXACT), worker({ replies: [{ chunks: [], holdOpen: true }, {}] }).fetcher);
    await askFree();
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect.element(page.getByRole('button', { name: 'Write it again' })).toBeVisible();
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('Stopped before its first words. It stays held for you for 10 minutes.');
  });
});
```

`apps/web/src/lib/reading/own-key/writing.test.ts` (change):

```diff
diff --git a/apps/web/src/lib/reading/own-key/writing.test.ts b/apps/web/src/lib/reading/own-key/writing.test.ts
--- a/apps/web/src/lib/reading/own-key/writing.test.ts
+++ b/apps/web/src/lib/reading/own-key/writing.test.ts
@@ -196,6 +196,14 @@ describe('endedLine, with where it ended', () => {
   });
 });
 
+describe('endedLine, for a free reading', () => {
+  it('offers only to keep it, as a free reading is written once', () => {
+    expect(endedLine('stopped', 'Anthropic', 'The core', false)).toBe(
+      'Stopped early, partway through the core. Keep it as it is: a free reading is written once.',
+    );
+  });
+});
+
 describe('endedLine', () => {
   it('says how a reading that ended before its end ended, and what the visitor can do', () => {
     expect([
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run src/lib/reading/own-key/writing.test.ts src/components/reading/ReadingPage.free.browser.test.ts`
Expected: FAIL, `19 failed | 25 passed (44)`: nine page tests in each browser (the two that pass check what a page without the free path already lacks) and the free ended line's unit test.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/Menu.svelte` (change):

```diff
diff --git a/apps/web/src/components/reading/Menu.svelte b/apps/web/src/components/reading/Menu.svelte
--- a/apps/web/src/components/reading/Menu.svelte
+++ b/apps/web/src/components/reading/Menu.svelte
@@ -51,6 +51,8 @@ type Props = {
   path?: Snippet<[() => ReadingRequest]>;
   /** The second path leads the menu's foot, set before "Take it to a chat" (own-key comps decision 5). */
   pathLeads?: boolean;
+  /** The free path, first among the second paths after "Take it to a chat" (free-reading spec §2 step 1). */
+  free?: Snippet<[() => ReadingRequest]>;
 };
 let {
   child,
@@ -67,6 +69,7 @@ let {
   question = $bindable(''),
   path,
   pathLeads = false,
+  free,
 }: Props = $props();
 const uid = $props.id();
 
@@ -217,6 +220,8 @@ async function download(): Promise<void> {
   {/if}
 </section>
 
+{#if free}{@render free(request)}{/if}
+
 {#if path && !pathLeads}{@render path(request)}{/if}
 
 <style>
```

`apps/web/src/components/reading/ReadingPage.svelte` (change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -16,6 +16,17 @@ import { bookOf, citationsOf, LAST_PAGE, pageTitles } from '../../lib/reading/bo
 import { checkCitations, countCitations, readingIds } from '../../lib/reading/citations';
 import { constellationOf } from '../../lib/reading/constellation';
 import { downloadName } from '../../lib/reading/download';
+import {
+  askCode,
+  type FreeRefusal,
+  type FreeStatus,
+  type FreeToken,
+  freeStatus,
+  streamFree,
+  verifyCode,
+} from '../../lib/reading/free/api';
+import { type Check, turnstileCheck } from '../../lib/reading/free/turnstile';
+import { freeModelName, freeProblemWords, providerName, readingWords } from '../../lib/reading/free/words';
 import { chartLight, type Frontis, frontispieces } from '../../lib/reading/frontis';
 import { type Block, parseReading } from '../../lib/reading/markdown';
 import {
@@ -46,7 +57,7 @@ import {
   writingTally,
   written,
 } from '../../lib/reading/own-key/writing';
-import { buildPrompt } from '../../lib/reading/prompt';
+import { buildPrompt, type PromptInput } from '../../lib/reading/prompt';
 import { whatItReads } from '../../lib/reading/reads';
 import { type ReadingChart, readingChart } from '../../lib/reading/rebuild';
 import { newestFirst, type ReadingRecord } from '../../lib/reading/record';
@@ -76,6 +87,7 @@ import Gather from '../chart/Gather.svelte';
 import BackMatter from './BackMatter.svelte';
 import Contents from './Contents.svelte';
 import FollowUps, { type Answering } from './FollowUps.svelte';
+import FreePath from './FreePath.svelte';
 import FrontisChannels from './FrontisChannels.svelte';
 import FrontisChapter from './FrontisChapter.svelte';
 import FrontisCharts from './FrontisCharts.svelte';
@@ -123,6 +135,8 @@ type Props = {
   fetch?: Fetcher;
   /** The address's query: OpenRouter's sign-in comes back with its code there. */
   search?: () => string;
+  /** Turnstile's check for a free reading's code, loaded only when the free path is opened; a stand-in in tests. */
+  check?: (into: HTMLElement, siteKey: string) => Promise<Check>;
 };
 
 /** The engine's downloads start after the page has loaded, so they never compete with its first paint. */
@@ -153,6 +167,7 @@ let {
   keys = new KeyRing(),
   fetch: fetcher = (request: Request, init?: RequestInit) => globalThis.fetch(request, init),
   search = () => location.search,
+  check = turnstileCheck,
 }: Props = $props();
 
 const CHECKING = "Checking this reading's tags on this device…";
@@ -206,10 +221,13 @@ const ownCharts = new Map<string, Promise<ReadingChart | null>>();
 let held = $state.raw<ReadingRecord[]>([]);
 let book = $state<ReturnType<typeof ReadingBook> | null>(null);
 let forgotten = false;
-/** A reading being written with the visitor's key: what it was asked with, its words so far, and its Stop. */
+/** What writes a reading: the visitor's own key, or a free reading's token, the Worker asking with the server's key. */
+type Writer = { kind: 'own'; asked: WriteAsked } | { kind: 'free'; token: FreeToken };
+/** A reading being written: what writes it, the chart data and prompt it is written from, its words so far, its Stop. */
 type Asking = {
-  asked: WriteAsked;
+  writer: Writer;
   request: ReadingRequest;
+  input: PromptInput;
   prompt: string;
   made: PromptMade;
   state: Writing;
@@ -230,6 +248,13 @@ let followAnswer = $state.raw<Answering | null>(null);
 let followStop: AbortController | null = null;
 /** The question in "Your questions"' box, kept here so a page turn keeps it. */
 let followDraft = $state('');
+/** Free readings as the Worker last said they stand; null while they are off or out of reach (free-reading spec §2). */
+let freeNow = $state.raw<FreeStatus | null>(null);
+/** A verified free reading that couldn't start, held to be written again, and why it didn't start. */
+let freeHeld = $state.raw<FreeToken | null>(null);
+let freeProblem = $state<string | null>(null);
+/** The free path is open, so its button holds the Ember and Copy prompt turns quiet. */
+let freeActive = $state(false);
 
 const today = $derived(localDate(now(), timeZone));
 const age = $derived(profile ? ageOn(profile.details.date, today) : 0);
@@ -347,19 +372,37 @@ function href(id: string): string {
 
 function subFor(record: ReadingRecord): string {
   const voice = record.request ? `${VOICES[record.request.voice].label.toLowerCase()} ` : '';
-  const line = `A ${voice}reading of ${name}'s birth moment, kept ${keptOn(record)}.`;
+  const free =
+    record.source.path === 'free'
+      ? `, written free by ${freeModelName(record.source.provider, record.source.model)}`
+      : '';
+  const line = `A ${voice}reading of ${name}'s birth moment${free}, kept ${keptOn(record)}.`;
   const last = openBook?.pages.at(-1)?.title;
   return record.stoppedEarly && last ? `${line} Stopped early: it ends partway through ${pageInSentence(last)}.` : line;
 }
 
-/** The line under a reading being written: what writes it, with whose key (comps decision 8). */
+/** The model writing a reading, as its provider names it. */
+const writerModel = (writer: Writer): string =>
+  writer.kind === 'own' ? writer.asked.model.name : freeModelName(writer.token.provider, writer.token.model);
+/** The provider writing a reading, by name. */
+const writerProvider = (writer: Writer): string =>
+  writer.kind === 'own' ? writer.asked.preset.name : providerName(writer.token.provider);
+
+/** The line under a reading being written: what writes it, with whose key or free (comps decision 8). */
 function writingLine(current: Asking): string {
-  const { preset, model } = current.asked;
+  const { writer } = current;
+  const model = writerModel(writer);
+  const voice = VOICES[current.request.voice].label.toLowerCase();
+  if (writer.kind === 'free') {
+    return writingLive
+      ? `Being written by ${model}, free.`
+      : `A ${voice} reading of ${name}'s birth moment, written free by ${model}.`;
+  }
+  const { preset } = writer.asked;
   const by = preset.local ? `with ${preset.name} on this computer` : `with your ${preset.name} key`;
-  if (writingLive) return `Being written by ${model.name}, ${by}.`;
+  if (writingLive) return `Being written by ${model}, ${by}.`;
   // Ended, the line says whose reading it is, in what voice, as the kept one does (comps decision 9).
-  const voice = VOICES[current.request.voice].label.toLowerCase();
-  return `A ${voice} reading of ${name}'s birth moment, written by ${model.name} ${by}.`;
+  return `A ${voice} reading of ${name}'s birth moment, written by ${model} ${by}.`;
 }
 
 /** An answer being written, and a question being typed, belong to the reading they were asked of: leaving it ends them. */
@@ -653,8 +696,9 @@ function made(): PromptMade | null {
   return { profile, envelope, timing, ids: [...here], today, now: now() };
 }
 
-function promptFor(owner: Profile, from: PromptMade, request: ReadingRequest): string {
-  return buildPrompt({
+/** The chart data a prompt is built from: a free reading sends it, and the Worker builds the same prompt (spec §3). */
+function inputFor(owner: Profile, from: PromptMade, request: ReadingRequest): PromptInput {
+  return {
     envelope: from.envelope,
     timing: from.timing,
     request,
@@ -663,7 +707,11 @@ function promptFor(owner: Profile, from: PromptMade, request: ReadingRequest): s
     timeZone,
     conventions: owner.conventions,
     returning: kept.length > 0,
-  });
+  };
+}
+
+function promptFor(owner: Profile, from: PromptMade, request: ReadingRequest): string {
+  return buildPrompt(inputFor(owner, from, request));
 }
 
 /** Copying or downloading saves the request as waiting (spec §3.3); the same prompt again keeps the one that waits. */
@@ -722,49 +770,66 @@ async function keep(text: string, answering: ReadingRecord | null): Promise<void
 }
 
 /**
- * Writes a reading with the visitor's key (spec §2.3 step 5): the prompt as the one user turn, its words streamed into
- * the book as they arrive, drawn at most once a frame. Written to its end, it is kept; a reply that ends before a word
- * goes back to the menu with what went wrong; one that ends early waits on the visitor's Keep it or Write it again.
+ * Writes a reading (spec §2.3 step 5): with the visitor's key, the prompt as the one user turn; free, the chart data
+ * sent to the Worker, which builds the same prompt (free-reading spec §3). Its words stream into the book as they
+ * arrive, drawn at most once a frame. Written to its end, it is kept; a reply that ends before a word goes back to the
+ * menu with what went wrong; one that ends early waits on the visitor's Keep it, or Write it again with a key.
  */
-async function write(asked: WriteAsked, request: ReadingRequest): Promise<void> {
+async function write(writer: Writer, request: ReadingRequest): Promise<void> {
   const from = made();
   if (!from || !profile || forgotten) return;
   asking?.stop.abort();
-  const prompt = promptFor(profile, from, request);
+  const input = inputFor(profile, from, request);
+  const prompt = buildPrompt(input);
   const stop = new AbortController();
   ownProblem = null;
-  keyLeads = true;
+  freeProblem = null;
+  freeHeld = null;
+  freeActive = false;
+  if (writer.kind === 'own') keyLeads = true;
   writingPage = 0;
-  asking = { asked, request, prompt, made: from, state: NOT_YET, stop };
+  asking = { writer, request, input, prompt, made: from, state: NOT_YET, stop };
   await focusTitle();
   let state = NOT_YET;
+  let refusal: FreeRefusal | null = null;
   let frame = 0;
   const show = (): void => {
     frame = 0;
     if (asking?.stop === stop) asking = { ...asking, state };
   };
-  const endpoint = endpointFor(asked.preset, asked.key);
   const options = { signal: stop.signal, fetch: fetcher };
-  for await (const part of streamReply(
-    adapterFor(asked.preset),
-    endpoint,
-    asked.model,
-    conversation(prompt),
-    options,
-  )) {
+  const parts =
+    writer.kind === 'own'
+      ? streamReply(
+          adapterFor(writer.asked.preset),
+          endpointFor(writer.asked.preset, writer.asked.key),
+          writer.asked.model,
+          conversation(prompt),
+          options,
+        )
+      : streamFree('reading', { token: writer.token.token, chart: input }, options);
+  for await (const part of parts) {
     if (asking?.stop !== stop) return;
+    if (part.kind === 'refusal') {
+      refusal = part.refusal;
+      break;
+    }
     state = written(state, part);
     if (!frame) frame = requestAnimationFrame(show);
   }
   cancelAnimationFrame(frame);
   if (asking?.stop !== stop) return;
   asking = { ...asking, state };
+  if (writer.kind === 'free') void askFree();
   if (shownText(state.text).trim() === '') {
-    // No words came: back to the menu, saying why, unless the visitor's own Stop ended it.
+    // No words came: back to the menu, saying why, unless the visitor's own Stop ended a reading with a key.
     asking = null;
-    const nothing =
-      state.ended === 'done' ? { kind: 'other' as const, said: null } : { kind: 'unavailable' as const, said: null };
-    if (state.ended !== 'stopped') ownProblem = { preset: asked.preset.id, problem: state.problem ?? nothing };
+    if (writer.kind === 'free') freeDidntStart(writer.token, refusal, state);
+    else if (state.ended !== 'stopped') {
+      const nothing =
+        state.ended === 'done' ? { kind: 'other' as const, said: null } : { kind: 'unavailable' as const, said: null };
+      ownProblem = { preset: writer.asked.preset.id, problem: state.problem ?? nothing };
+    }
     await focusTitle();
   } else if (state.ended === 'done') await keepWritten();
   else {
@@ -777,6 +842,34 @@ async function write(asked: WriteAsked, request: ReadingRequest): Promise<void>
   }
 }
 
+/**
+ * A free reading that wrote no words (free-reading spec §2 step 6): one the Worker refused is held again only when it
+ * may be tried again (`failed`); one stopped, dropped or out of reach before its first words stays held, as the Worker
+ * holds it, for 10 minutes.
+ */
+function freeDidntStart(token: FreeToken, refusal: FreeRefusal | null, state: Writing): void {
+  if (refusal) {
+    freeHeld = refusal.kind === 'failed' ? token : null;
+    freeProblem = readingWords(refusal);
+    return;
+  }
+  freeHeld = token;
+  if (state.ended === 'stopped') freeProblem = 'Stopped before its first words. It stays held for you for 10 minutes.';
+  else freeProblem = readingWords({ kind: state.problem?.kind === 'unreachable' ? 'unreachable' : 'failed' });
+}
+
+/** Asks the Worker how free readings stand, and again when the next slot opens, at least hourly (spec §2 step 1). */
+let freeTimer: ReturnType<typeof setTimeout> | undefined;
+async function askFree(): Promise<void> {
+  clearTimeout(freeTimer);
+  const status = await freeStatus({ fetch: fetcher });
+  if (forgotten) return;
+  freeNow = status;
+  if (!status?.next) return;
+  const wait = Math.max(Date.parse(status.next) - now().getTime(), 0) + 1000;
+  freeTimer = setTimeout(() => void askFree(), Math.min(wait, 3_600_000));
+}
+
 /** Keeps the reading as it was written, marked stopped early unless it was written to its end (spec §7). */
 /** Keep it pressed twice before the first keeps keeps one reading. */
 let keeping = false;
@@ -794,7 +887,11 @@ async function keepWritten(): Promise<void> {
 
 /** The record a reading written with the key is kept as. */
 function writtenRecord(current: Asking): ReadingRecord {
-  const source = { path: 'own-key', provider: current.asked.preset.id, model: current.asked.model.id } as const;
+  const { writer } = current;
+  const source =
+    writer.kind === 'own'
+      ? ({ path: 'own-key', provider: writer.asked.preset.id, model: writer.asked.model.id } as const)
+      : ({ path: 'free', provider: writer.token.provider, model: writer.token.model } as const);
   const done = current.state.ended === 'done';
   // Written to its end, the reading is kept as written; one ended early drops a tag it was still writing.
   const text = done ? current.state.text : shownText(current.state.text);
@@ -825,8 +922,9 @@ async function leaveWriting(): Promise<void> {
   if (asking === current) asking = null;
 }
 
+/** Writes it again with the key; a free reading is written once, its slot spent once its words began. */
 function writeAgain(): void {
-  if (asking) void write(asking.asked, asking.request);
+  if (asking?.writer.kind === 'own') void write(asking.writer, asking.request);
 }
 
 /**
@@ -993,8 +1091,10 @@ onMount(() => {
     navigate('/#forgotten');
   });
   void load();
+  void askFree();
   return () => {
     removeEventListener('hashchange', reopen);
+    clearTimeout(freeTimer);
     stop();
   };
 });
@@ -1068,14 +1168,36 @@ onMount(() => {
     {ready}
     leading={keyLeads}
     problem={ownProblem}
-    quiet={pasted}
+    quiet={pasted || freeActive || freeHeld !== null}
     onready={(ready) => (ownReady = ready)}
-    onwrite={(asked) => void write(asked, request())}
+    onwrite={(asked) => void write({ kind: 'own', asked }, request())}
     onconnect={(remember) => void connect(remember, request())}
     onchoose={(choice) => void chooseOwn(choice)}
   />
 {/snippet}
 
+{#snippet freePath(request: () => ReadingRequest)}
+  {#if freeNow}
+    <FreePath
+      status={freeNow}
+      {ready}
+      quiet={pasted || ownReady}
+      held={freeHeld}
+      problem={freeProblem}
+      askCode={(email, answer) => askCode(email, answer, { fetch: fetcher })}
+      verifyCode={(email, code) => verifyCode(email, code, { fetch: fetcher })}
+      {check}
+      onactive={(active) => (freeActive = active)}
+      onverified={(token) => void write({ kind: 'free', token }, request())}
+      onwrite={() => {
+        if (freeHeld) void write({ kind: 'free', token: freeHeld }, request());
+      }}
+      {now}
+      {timeZone}
+    />
+  {/if}
+{/snippet}
+
 {#snippet writingFoot()}
   {#if asking}
     {@const state = asking.state}
@@ -1089,25 +1211,38 @@ onMount(() => {
         <button type="button" class="stop" onclick={() => asking?.stop.abort()}><i aria-hidden="true"></i>Stop</button>
       </div>
     {:else if state.problem}
+      {@const writer = asking.writer}
       <div class="own-foot">
         <div class="foot-problem" role="alert">
-          <p>{problemWords(state.problem, asking.asked.preset, asking.asked.model.id)}</p>
-          <p class="then">What it wrote before it stopped is here: keep it, or write it again.</p>
+          {#if writer.kind === 'own'}
+            <p>{problemWords(state.problem, writer.asked.preset, writer.asked.model.id)}</p>
+            <p class="then">What it wrote before it stopped is here: keep it, or write it again.</p>
+          {:else}
+            <p>{freeProblemWords(state.problem, writer.token.provider)}</p>
+            <p class="then">What it wrote before it stopped is here to keep: a free reading is written once.</p>
+          {/if}
         </div>
         <div class="ended-actions">
-          <button type="button" class="go" onclick={writeAgain}>
-            Write it again
-            <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true">
-              <path d="M1 7h16M12 2l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8"></path>
-            </svg>
-          </button>
-          <button type="button" class="quiet" onclick={() => void keepWritten()}>Keep what came</button>
+          {#if writer.kind === 'own'}
+            <button type="button" class="go" onclick={writeAgain}>
+              Write it again
+              <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true">
+                <path d="M1 7h16M12 2l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8"></path>
+              </svg>
+            </button>
+          {/if}
+          <button type="button" class={writer.kind === 'own' ? 'quiet' : 'go'} onclick={() => void keepWritten()}>Keep what came</button>
         </div>
       </div>
     {:else if state.ended && state.ended !== 'done'}
       <div class="own-foot">
         <p class="ended" role="status">
-          {endedLine(state.ended, asking.asked.preset.name, writingBook?.pages.at(-1)?.title ?? null)}
+          {endedLine(
+            state.ended,
+            writerProvider(asking.writer),
+            writingBook?.pages.at(-1)?.title ?? null,
+            asking.writer.kind === 'own',
+          )}
         </p>
         <div class="ended-actions">
           <button type="button" class="go" onclick={() => void keepWritten()}>
@@ -1116,7 +1251,9 @@ onMount(() => {
               <path d="M1 7h16M12 2l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8"></path>
             </svg>
           </button>
-          <button type="button" class="quiet" onclick={writeAgain}>Write it again</button>
+          {#if asking.writer.kind === 'own'}
+            <button type="button" class="quiet" onclick={writeAgain}>Write it again</button>
+          {/if}
         </div>
       </div>
     {/if}
@@ -1246,7 +1383,7 @@ onMount(() => {
             rough={profile ? !profile.input.time.known : false}
             returning={kept.length > 0}
             {ready}
-            quiet={pasted || ownReady}
+            quiet={pasted || ownReady || freeActive || freeHeld !== null}
             oncopy={copy}
             ondownload={downloadPrompt}
             facts={chartFacts}
@@ -1255,6 +1392,7 @@ onMount(() => {
             bind:question={menuQuestion}
             path={ownPath}
             pathLeads={keyLeads}
+            free={freePath}
           />
           <PasteBack
             {waiting}
```

`apps/web/src/lib/reading/own-key/writing.ts` (change):

```diff
diff --git a/apps/web/src/lib/reading/own-key/writing.ts b/apps/web/src/lib/reading/own-key/writing.ts
--- a/apps/web/src/lib/reading/own-key/writing.ts
+++ b/apps/web/src/lib/reading/own-key/writing.ts
@@ -129,8 +129,16 @@ export function pageInSentence(title: string): string {
   return MENU_PAGES.has(title) ? `${title.charAt(0).toLowerCase()}${title.slice(1)}` : `“${title}”`;
 }
 
-/** How a reading that ended before its end ended, and on which page, for the foot (own-key comps decision 9). */
-export function endedLine(reason: Exclude<EndReason, 'done'>, provider: string, where: string | null = null): string {
+/**
+ * How a reading that ended before its end ended, and on which page, for the foot (own-key comps decision 9). A free
+ * reading can't be written again (`again` false): its slot was spent once its words began.
+ */
+export function endedLine(
+  reason: Exclude<EndReason, 'done'>,
+  provider: string,
+  where: string | null = null,
+  again = true,
+): string {
   const partway = where ? ` partway through ${pageInSentence(where)}` : '';
   const how = where
     ? {
@@ -145,5 +153,5 @@ export function endedLine(reason: Exclude<EndReason, 'done'>, provider: string,
         refused: `${provider} stopped it partway.`,
         dropped: 'The connection closed before it finished.',
       }[reason];
-  return `${how} Keep it as it is, or write it again.`;
+  return `${how} ${again ? 'Keep it as it is, or write it again.' : 'Keep it as it is: a free reading is written once.'}`;
 }
```

`apps/web/src/lib/reading/session.ts` (change):

```diff
diff --git a/apps/web/src/lib/reading/session.ts b/apps/web/src/lib/reading/session.ts
--- a/apps/web/src/lib/reading/session.ts
+++ b/apps/web/src/lib/reading/session.ts
@@ -68,7 +68,7 @@ export function ownKeyRecord(
   request: ReadingRequest,
   prompt: string,
   text: string,
-  source: { path: 'own-key'; provider: string; model: string },
+  source: { path: 'own-key' | 'free'; provider: string; model: string },
   { stoppedEarly, now }: { stoppedEarly: boolean; now: Date },
 ): ReadingRecord {
   return {
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run src/lib/reading/own-key/writing.test.ts src/components/reading/ReadingPage.free.browser.test.ts`
Expected: PASS, `44 passed (44)`.

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web
git commit -m "feat(web): a free reading written through the Worker into the book" -m "The free path joins the menu's foot after Take it to a chat. A verified code writes the reading at once from the chart data, the Worker building the same prompt; it is kept as a free reading by its model, and one that couldn't start goes back to the free path, held." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: A free reading's questions

**Files:**
- Test: `apps/web/src/components/reading/FollowUps.browser.test.ts`
- Modify: `apps/web/src/components/reading/FollowUps.svelte`
- Test: `apps/web/src/components/reading/FreePath.browser.test.ts`
- Test: `apps/web/src/components/reading/ReadingPage.free.browser.test.ts`
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Test: `apps/web/src/lib/reading/free/api.test.ts`
- Modify: `apps/web/src/lib/reading/free/api.ts`
- Test: `apps/web/src/lib/reading/free/kept.test.ts`
- Create: `apps/web/src/lib/reading/free/kept.ts`
- Modify: `apps/web/src/lib/storage/profiles.ts`
- Modify: `apps/web/worker/free/routes.ts`
- Test: `apps/web/worker/free/sign-in.test.ts`

**Interfaces:**
- Consumes: Task 4's `Writer`, `Asking.input`, `streamFree('follow-up', …)`; Task 2's `followUpWords`, `freeProblemWords`.
- Produces: `src/lib/reading/free/kept.ts`: `type FreeKept = { reading; token; provider; model; expires; questions; chart: PromptInput }`, `keepFree(list, entry, now)`, `freeKeptFor(list, reading, now)`, `keptFrom(value, now)`. `Settings.freeReadings: FreeKept[]`. `FreeToken.questions: number`, given by `POST /api/free/verify` as the Worker's `followUps`. `FollowUps`: `type FreeAsking = { free: true; provider: FreeProvider; name: string; left: number }`, `asking: FollowUpWith | FreeAsking | null`, `Answering.words?: string | null`, `closed?: string | null`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/FollowUps.browser.test.ts` (change):

```diff
diff --git a/apps/web/src/components/reading/FollowUps.browser.test.ts b/apps/web/src/components/reading/FollowUps.browser.test.ts
--- a/apps/web/src/components/reading/FollowUps.browser.test.ts
+++ b/apps/web/src/components/reading/FollowUps.browser.test.ts
@@ -14,12 +14,15 @@ const THREAD: ThreadTurn[] = [
   { role: 'reader', text: 'You begin things ⟦hd:type:manifestor⟧.', at: '2026-12-23T10:00:20.000Z' },
 ];
 
+const FREE = { free: true as const, provider: 'anthropic' as const, name: 'Claude Opus 5.5', left: 2 };
+
 type Over = Partial<{
   thread: ThreadTurn[];
-  asking: typeof WITH | null;
+  asking: typeof WITH | typeof FREE | null;
   answer: unknown;
   waiting: string | null;
   still: boolean;
+  closed: string | null;
 }>;
 async function questions(over: Over = {}) {
   const onask = vi.fn();
@@ -37,6 +40,7 @@ async function questions(over: Over = {}) {
     onask,
     onstop,
     timeZone: 'UTC',
+    closed: over.closed ?? null,
   });
   return { view, onask, onstop };
 }
@@ -241,4 +245,43 @@ describe('Your questions', () => {
     await questions({ waiting: WAITS });
     await expect.element(page.getByText(WAITS)).toBeVisible();
   });
+
+  it('says a free reading’s question is asked free of its model, and how many are left (free-reading spec §2 step 5)', async () => {
+    await questions({ asking: FREE });
+    await expect
+      .element(
+        page.getByText(
+          'Asked free of Claude Opus 5.5, with the prompt, the reading and these questions so far. 2 questions left.',
+        ),
+      )
+      .toBeVisible();
+  });
+
+  it('asks nothing more once a free reading’s questions are used, saying so', async () => {
+    await questions({ asking: { ...FREE, left: 0 } });
+    await expect.element(page.getByText('That was this free reading’s last question.')).toBeVisible();
+    await expect.element(ask()).toBeDisabled();
+  });
+
+  it('says what went wrong with a free question in the words the page gave', async () => {
+    const answer = {
+      question: 'And then?',
+      at: '2026-12-23T11:00:00.000Z',
+      text: '',
+      live: false,
+      problem: { kind: 'other', said: null },
+      words: 'Questions about a free reading close 7 days after it was written.',
+    };
+    await questions({ asking: FREE, answer });
+    await expect
+      .element(page.getByRole('alert'))
+      .toHaveTextContent('Questions about a free reading close 7 days after it was written.');
+  });
+
+  it('says why a free reading’s questions are closed, in place of how to get a key', async () => {
+    const closed =
+      'Questions about this free reading closed 7 days after it was written, or were asked on another device. To ask more, paste your own key under A new reading.';
+    await questions({ asking: null, closed });
+    await expect.element(page.getByText(closed)).toBeVisible();
+  });
 });
```

`apps/web/src/components/reading/FreePath.browser.test.ts` (change):

```diff
diff --git a/apps/web/src/components/reading/FreePath.browser.test.ts b/apps/web/src/components/reading/FreePath.browser.test.ts
--- a/apps/web/src/components/reading/FreePath.browser.test.ts
+++ b/apps/web/src/components/reading/FreePath.browser.test.ts
@@ -12,6 +12,7 @@ const TOKEN: FreeToken = {
   provider: 'anthropic',
   model: 'claude-opus-5-5',
   expires: '2026-12-31T10:30:00.000Z',
+  questions: 3,
 };
 const HELD: FreeAnswer<{ heldUntil: string }> = { ok: true, value: { heldUntil: '2026-12-24T10:40:00.000Z' } };
```

`apps/web/src/components/reading/ReadingPage.free.browser.test.ts` (change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.free.browser.test.ts b/apps/web/src/components/reading/ReadingPage.free.browser.test.ts
--- a/apps/web/src/components/reading/ReadingPage.free.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.free.browser.test.ts
@@ -33,7 +33,13 @@ const words = (text: string): string =>
   event('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } });
 const ENDED = `${event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } })}${event('message_stop', { type: 'message_stop' })}`;
 const OPEN = { available: true, open: 2, next: '2026-12-18T15:00:00.000Z', paused: false, siteKey: 'site-key' };
-const TOKEN = { token: 't.sig', provider: 'anthropic', model: 'claude-opus-5-5', expires: '2026-12-25T12:00:00.000Z' };
+const TOKEN = {
+  token: 't.sig',
+  provider: 'anthropic',
+  model: 'claude-opus-5-5',
+  expires: '2026-12-25T12:00:00.000Z',
+  questions: 3,
+};
 
 type Reply = { chunks?: string[]; holdOpen?: boolean; refuse?: { status: number; kind: string } };
 
@@ -69,9 +75,13 @@ const check = async (): Promise<Check> => ({
   remove: () => {},
 });
 
-async function openPage(profile: Profile, fetcher: (request: Request, init?: RequestInit) => Promise<Response>) {
-  const store: ProfileStore = await storeWith([profile]);
-  await render(ReadingPage, {
+async function openPage(
+  profile: Profile,
+  fetcher: (request: Request, init?: RequestInit) => Promise<Response>,
+  existing?: ProfileStore,
+) {
+  const store: ProfileStore = existing ?? (await storeWith([profile]));
+  const view = await render(ReadingPage, {
     openStore: async () => store,
     engine: fakeEngine(),
     engineVersion: EXACT.engine.version,
@@ -91,7 +101,7 @@ async function openPage(profile: Profile, fetcher: (request: Request, init?: Req
     fetch: fetcher,
     check,
   });
-  return { store };
+  return { store, view };
 }
 
 const copyButton = () => page.getByRole('button', { name: 'Copy prompt' });
@@ -200,4 +210,62 @@ describe('the reading page, written free (free-reading spec §2)', () => {
       .element(page.getByRole('alert'))
       .toHaveTextContent('Stopped before its first words. It stays held for you for 10 minutes.');
   });
+
+  it('asks a free reading’s question through the Worker, with its token and the chart it was written from', async () => {
+    const profile = profileOf(EXACT);
+    const free = worker({ replies: [{}, { chunks: [words('Saturn waits.'), ENDED] }] });
+    const { store } = await openPage(profile, free.fetcher);
+    await askFree();
+    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
+    await page.getByRole('button', { name: 'Your questions', exact: true }).click();
+    await page.getByRole('textbox', { name: 'Ask about this reading' }).fill('And Saturn?');
+    await page.getByRole('button', { name: 'Ask', exact: true }).click();
+    await expect.element(page.getByRole('main').getByText('Saturn waits.')).toBeVisible();
+    const reading = free.asked.find((a) => a.path === 'reading')?.body as { chart: unknown };
+    const asked = free.asked.find((a) => a.path === 'follow-up')?.body as Record<string, unknown>;
+    const [kept] = (await store.readings(profile.id)).filter((r) => r.state === 'kept');
+    expect([asked['token'], asked['chart'], asked['reading'], asked['question'], kept?.thread.length]).toEqual([
+      't.sig',
+      reading.chart,
+      READING,
+      'And Saturn?',
+      2,
+    ]);
+  });
+
+  it('counts a free reading’s questions left', async () => {
+    const free = worker({ replies: [{}, { chunks: [words('Saturn waits.'), ENDED] }] });
+    await openPage(profileOf(EXACT), free.fetcher);
+    await askFree();
+    await page.getByRole('button', { name: 'Your questions', exact: true }).click();
+    await expect.element(page.getByText(/3 questions left\.$/)).toBeVisible();
+    await page.getByRole('textbox', { name: 'Ask about this reading' }).fill('And Saturn?');
+    await page.getByRole('button', { name: 'Ask', exact: true }).click();
+    await expect.element(page.getByText(/2 questions left\.$/)).toBeVisible();
+  });
+
+  it('still asks free once the page is opened again, from what this device kept', async () => {
+    const profile = profileOf(EXACT);
+    const free = worker({ replies: [{}, { chunks: [words('Saturn waits.'), ENDED] }] });
+    const first = await openPage(profile, free.fetcher);
+    await askFree();
+    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
+    first.view.unmount();
+    await openPage(profile, free.fetcher, first.store);
+    await page.getByRole('button', { name: 'Your questions', exact: true }).click();
+    await page.getByRole('textbox', { name: 'Ask about this reading' }).fill('And Saturn?');
+    await page.getByRole('button', { name: 'Ask', exact: true }).click();
+    await expect.element(page.getByRole('main').getByText('Saturn waits.')).toBeVisible();
+    expect(free.asked.filter((a) => a.path === 'follow-up')).toHaveLength(1);
+  });
+
+  it('words a free question the Worker refused', async () => {
+    const free = worker({ replies: [{}, { refuse: { status: 403, kind: 'no-more' } }] });
+    await openPage(profileOf(EXACT), free.fetcher);
+    await askFree();
+    await page.getByRole('button', { name: 'Your questions', exact: true }).click();
+    await page.getByRole('textbox', { name: 'Ask about this reading' }).fill('And Saturn?');
+    await page.getByRole('button', { name: 'Ask', exact: true }).click();
+    await expect.element(page.getByRole('alert')).toHaveTextContent('That was this reading’s last question.');
+  });
 });
```

`apps/web/src/lib/reading/free/api.test.ts` (change):

```diff
diff --git a/apps/web/src/lib/reading/free/api.test.ts b/apps/web/src/lib/reading/free/api.test.ts
--- a/apps/web/src/lib/reading/free/api.test.ts
+++ b/apps/web/src/lib/reading/free/api.test.ts
@@ -93,6 +93,7 @@ describe('askCode and verifyCode', () => {
       provider: 'anthropic',
       model: 'claude-opus-5-5',
       expires: '2026-12-31T10:30:00.000Z',
+      questions: 3,
     };
     const { seen, options } = server(() => Response.json(token));
     expect([await verifyCode('ana@example.com', '123456', options), seen[0]?.body]).toEqual([
```

`apps/web/src/lib/reading/free/kept.test.ts` (new):

```ts
import { describe, expect, it } from 'vitest';
import { type FreeKept, freeKeptFor, keepFree, keptFrom } from './kept.ts';

const CHART = {
  envelope: {},
  timing: {},
  request: { ticks: [], voice: 'gentle', question: '', child: false },
} as never;
const entry = (reading: string, expires = '2026-12-31T10:30:00.000Z'): FreeKept => ({
  reading,
  token: `token-${reading}`,
  provider: 'anthropic',
  model: 'claude-opus-5-5',
  expires,
  questions: 3,
  chart: CHART,
});
const NOW = new Date('2026-12-24T10:30:00Z');

describe('what this device keeps of a free reading for its questions (free-reading spec §2 step 5)', () => {
  it('keeps a reading’s token and chart, in place of any it kept for the same reading', () => {
    const list = keepFree([entry('a'), entry('b')], { ...entry('a'), token: 'newer' }, NOW);
    expect(list.map((e) => [e.reading, e.token])).toEqual([
      ['b', 'token-b'],
      ['a', 'newer'],
    ]);
  });

  it('lets go of what it kept for readings past their 7 days', () => {
    const list = keepFree([entry('old', '2026-12-20T00:00:00.000Z')], entry('a'), NOW);
    expect(list.map((e) => e.reading)).toEqual(['a']);
  });

  it('gives a reading’s entry while its questions are open, and none after', () => {
    const list = [entry('a')];
    expect([freeKeptFor(list, 'a', NOW)?.token, freeKeptFor(list, 'a', new Date('2027-01-01T00:00:00Z'))]).toEqual([
      'token-a',
      null,
    ]);
  });

  it('reads back only entries of the right shape, and none past their 7 days', () => {
    const stored: unknown = [entry('a'), { reading: 'b' }, 'nonsense', entry('c', '2026-12-01T00:00:00.000Z')];
    expect([keptFrom(stored, NOW).map((e) => e.reading), keptFrom(undefined, NOW)]).toEqual([['a'], []]);
  });
});
```

`apps/web/worker/free/sign-in.test.ts` (change):

```diff
diff --git a/apps/web/worker/free/sign-in.test.ts b/apps/web/worker/free/sign-in.test.ts
--- a/apps/web/worker/free/sign-in.test.ts
+++ b/apps/web/worker/free/sign-in.test.ts
@@ -188,12 +188,14 @@ describe('POST verify (spec §2, §3)', () => {
       provider: string;
       model: string;
       expires: string;
+      questions: number;
     };
     const token = await readToken(TEST_SECRETS.FREE_TOKEN_SECRET, body.token);
-    expect([body.provider, body.model, body.expires, token?.provider]).toEqual([
+    expect([body.provider, body.model, body.expires, body.questions, token?.provider]).toEqual([
       'anthropic',
       'claude-opus-5-5',
       '2026-12-31T10:30:00.000Z',
+      3,
       'anthropic',
     ]);
   });
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run src/lib/reading/free worker/free/sign-in.test.ts src/components/reading/FollowUps.browser.test.ts src/components/reading/ReadingPage.free.browser.test.ts`
Expected: FAIL, `18 failed | 98 passed (116)` and `kept.test.ts` failing to import its missing module (7 of 8 files failed): the four free questions on the page in each browser, the four FollowUps tests in each browser, and the token's `questions` in the client's and the Worker's verify tests.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/FollowUps.svelte` (change):

```diff
diff --git a/apps/web/src/components/reading/FollowUps.svelte b/apps/web/src/components/reading/FollowUps.svelte
--- a/apps/web/src/components/reading/FollowUps.svelte
+++ b/apps/web/src/components/reading/FollowUps.svelte
@@ -1,5 +1,6 @@
 <script lang="ts">
 import { tick, untrack } from 'svelte';
+import type { FreeProvider } from '../../lib/reading/free/api';
 import { parseReading } from '../../lib/reading/markdown';
 import { QUESTION_MAX } from '../../lib/reading/menu';
 import type { Place, PromptFact } from '../../lib/reading/notes';
@@ -20,15 +21,19 @@ export type Answering = {
   text: string;
   live: boolean;
   problem: Problem | AnswerEnd | null;
+  /** A free question's problem, in the words the page gave it. */
+  words?: string | null;
 };
+/** A free reading's questions, asked through the Worker (free-reading spec §2 step 5): its model, and how many are left. */
+export type FreeAsking = { free: true; provider: FreeProvider; name: string; left: number };
 type Props = {
   thread: readonly ThreadTurn[];
   ids: ReadonlySet<string>;
   facts: ReadonlyMap<string, readonly PromptFact[]>;
   place: (id: string) => Place;
   href: (id: string) => string;
-  /** What the next question is asked with; null when no key is held, and the page says how to get one. */
-  asking: FollowUpWith | null;
+  /** What the next question is asked with: a key, or a free reading's token; null with neither, and the page says why. */
+  asking: FollowUpWith | FreeAsking | null;
   /** The answer being written, or the last one's problem. */
   answer: Answering | null;
   /** Why Ask waits: the chart this reading was written for is still being rebuilt, or couldn't be. Null once it can ask. */
@@ -42,6 +47,8 @@ type Props = {
   draft?: string;
   /** The reading's IDs couldn't be rebuilt on this device: its answers' tags are drawn, unchecked. */
   unchecked?: boolean;
+  /** Why this reading can't be asked about here, said in place of how to get a key: a free reading's questions closed. */
+  closed?: string | null;
 };
 let {
   thread,
@@ -58,6 +65,7 @@ let {
   still,
   draft = $bindable(''),
   unchecked = false,
+  closed = null,
 }: Props = $props();
 const uid = $props.id();
 
@@ -109,16 +117,29 @@ $effect(() => {
   });
 });
 /** Ask stays lit at rest, the page's Ember (comps decision 11); it waits only while an answer is written, or the chart. */
-const canAsk = $derived(waiting === null && !writing && asking !== null);
+const used = $derived(asking !== null && 'free' in asking && asking.left <= 0);
+const canAsk = $derived(waiting === null && !writing && asking !== null && !used);
 const emptyNow = $derived(empty && draft.trim() === '');
 
 const day = (at: string): string => askedOn(at, timeZone);
 
-function askedWith(chosen: FollowUpWith): string {
+function askedWith(chosen: FollowUpWith | FreeAsking): string {
+  if ('free' in chosen) {
+    if (chosen.left <= 0) return 'That was this free reading’s last question.';
+    const left = `${chosen.left} ${chosen.left === 1 ? 'question' : 'questions'} left`;
+    return `Asked free of ${chosen.name}, with the prompt, the reading and these questions so far. ${left}.`;
+  }
   const by = chosen.preset.local ? `${chosen.preset.name} on this computer` : `your ${chosen.preset.name} key`;
   return `Asked with ${by}, ${chosen.model.name}, with the prompt, the reading and these questions so far.`;
 }
 
+/** An answer's problem in words: a free one's as the page gave them, one asked with a key as its provider's. */
+function problemText(failed: Answering, chosen: FollowUpWith | FreeAsking): string {
+  if (failed.words) return failed.words;
+  if (!failed.problem || 'free' in chosen) return '';
+  return answerWords(failed.problem, chosen.preset, chosen.model.id);
+}
+
 function submit(event: SubmitEvent): void {
   event.preventDefault();
   if (!canAsk) return;
@@ -177,7 +198,7 @@ function submit(event: SubmitEvent): void {
       {/if}
     </div>
     {#if answer?.problem && !answer.live}
-      <p class="follow-problem" role="alert">{answerWords(answer.problem, asking.preset, asking.model.id)}</p>
+      <p class="follow-problem" role="alert">{problemText(answer, asking)}</p>
     {/if}
     {#if emptyNow}
       <p class="ask-first" id="{uid}-first">Write your question first.</p>
@@ -189,6 +210,8 @@ function submit(event: SubmitEvent): void {
   {:else if waiting}
     <!-- With no key held, why it can't be asked comes first: a key wouldn't help yet, or here. -->
     <p class="ask-waits" id="{uid}-with">{waiting}</p>
+  {:else if closed}
+    <p class="asked-with" id="{uid}-with">{closed}</p>
   {:else}
     <p class="asked-with" id="{uid}-with">
       To ask, paste your own key for a provider under A new reading, then come back to this page.
```

`apps/web/src/components/reading/ReadingPage.svelte` (change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -25,8 +25,15 @@ import {
   streamFree,
   verifyCode,
 } from '../../lib/reading/free/api';
+import { type FreeKept, freeKeptFor, keepFree, keptFrom } from '../../lib/reading/free/kept';
 import { type Check, turnstileCheck } from '../../lib/reading/free/turnstile';
-import { freeModelName, freeProblemWords, providerName, readingWords } from '../../lib/reading/free/words';
+import {
+  followUpWords,
+  freeModelName,
+  freeProblemWords,
+  providerName,
+  readingWords,
+} from '../../lib/reading/free/words';
 import { chartLight, type Frontis, frontispieces } from '../../lib/reading/frontis';
 import { type Block, parseReading } from '../../lib/reading/markdown';
 import {
@@ -44,7 +51,7 @@ import { followUpWith, QUESTIONS_TITLE, threadPage, withAnswer } from '../../lib
 import { KeyRing } from '../../lib/reading/own-key/keys';
 import { adapterFor, endpointFor, listModels } from '../../lib/reading/own-key/models';
 import { finishSignIn, signInCode, startSignIn } from '../../lib/reading/own-key/openrouter';
-import { type Problem, problemWords } from '../../lib/reading/own-key/problems';
+import { type AnswerEnd, answerWords, type Problem, problemWords } from '../../lib/reading/own-key/problems';
 import { conversation, type Fetcher, streamReply } from '../../lib/reading/own-key/reply';
 import {
   comingPages,
@@ -86,7 +93,7 @@ import EngineFailure from '../chart/EngineFailure.svelte';
 import Gather from '../chart/Gather.svelte';
 import BackMatter from './BackMatter.svelte';
 import Contents from './Contents.svelte';
-import FollowUps, { type Answering } from './FollowUps.svelte';
+import FollowUps, { type Answering, type FreeAsking } from './FollowUps.svelte';
 import FreePath from './FreePath.svelte';
 import FrontisChannels from './FrontisChannels.svelte';
 import FrontisChapter from './FrontisChapter.svelte';
@@ -175,6 +182,8 @@ const CANT_CHECK = "This device couldn't rebuild the chart this reading was writ
 const ASK_WAITS = 'Ask waits while this device rebuilds the chart this reading was written for.';
 const CANT_ASK =
   "This device couldn't rebuild the chart this reading was written for, so it can't be asked about here.";
+const FREE_CLOSED =
+  'A free reading’s questions can be asked for 7 days after it was written, on the device that asked for it. To ask more, paste your own key under A new reading.';
 /** How long a copied prompt keeps the menu in front: a visitor back within a day has come to paste its reading. */
 const WAITING_LEADS_MS = 86_400_000;
 const KEPT_NOTE =
@@ -255,6 +264,8 @@ let freeHeld = $state.raw<FreeToken | null>(null);
 let freeProblem = $state<string | null>(null);
 /** The free path is open, so its button holds the Ember and Copy prompt turns quiet. */
 let freeActive = $state(false);
+/** Free readings' tokens and charts, kept on this device for their questions' 7 days (free-reading spec §2 step 5). */
+let freeKept = $state.raw<FreeKept[]>([]);
 
 const today = $derived(localDate(now(), timeZone));
 const age = $derived(profile ? ageOn(profile.details.date, today) : 0);
@@ -309,6 +320,21 @@ const openFacts = $derived(
 );
 /** What the open reading's next question is asked with: its own key, or the visitor's choice; null with no key. */
 const openAsking = $derived(open ? followUpWith(open, ownChoice, keys) : null);
+/** A free reading's token and chart, while its questions are open on this device. */
+const openFree = $derived(open?.source.path === 'free' ? freeKeptFor(freeKept, open.id, now()) : null);
+/** A free reading's questions, asked free of its model while they last (spec §2 step 5). */
+const openFreeAsking = $derived<FreeAsking | null>(
+  open && openFree
+    ? {
+        free: true,
+        provider: openFree.provider,
+        name: freeModelName(openFree.provider, openFree.model),
+        left: Math.max(openFree.questions - open.thread.filter((turn) => turn.role === 'visitor').length, 0),
+      }
+    : null,
+);
+/** Why a free reading can't be asked about here, with no key either: its 7 days are over, or it was asked elsewhere. */
+const openClosed = $derived(open?.source.path === 'free' && !openFree && !openAsking ? FREE_CLOSED : null);
 /** Why the open reading can't be asked about yet, or on this device at all; null once its prompt and IDs are ready. */
 const openWaits = $derived(
   !open || (openPrompt !== null && open.ids !== null)
@@ -500,6 +526,7 @@ async function load(): Promise<void> {
     found = wanted ? ((await source.get(wanted)) ?? null) : await activeProfile(source);
     if (found) list = await source.readings(found.id);
     const stored = ownKeyChoice(await source.setting('ownKey'));
+    freeKept = keptFrom(await source.setting('freeReadings'), now());
     // Back from the sign-in, the section opens on OpenRouter, on the model last chosen there or its first.
     ownChoice = signedIn
       ? { preset: 'openrouter', model: stored?.preset === 'openrouter' ? stored.model : '' }
@@ -901,6 +928,7 @@ function writtenRecord(current: Asking): ReadingRecord {
 async function keepRecord(current: Asking): Promise<void> {
   const record = writtenRecord(current);
   await save(record);
+  await rememberFree(record, current);
   asking = null;
   openReading(record.id, KEPT_NOTE);
   await focusTitle();
@@ -915,13 +943,35 @@ async function leaveWriting(): Promise<void> {
   if (!current || writingLive || keeping) return;
   keeping = true;
   try {
-    await save(writtenRecord(current));
+    const record = writtenRecord(current);
+    await save(record);
+    await rememberFree(record, current);
   } finally {
     keeping = false;
   }
   if (asking === current) asking = null;
 }
 
+/**
+ * Keeps a free reading's token and the chart data it was written from on this device, for its questions' 7 days: the
+ * Worker answers a question only about that chart (spec §2 step 5). A browser that won't keep it loses only them.
+ */
+async function rememberFree(record: ReadingRecord, current: Asking): Promise<void> {
+  const { writer } = current;
+  if (writer.kind !== 'free' || forgotten) return;
+  const { token, provider, model, expires, questions } = writer.token;
+  freeKept = keepFree(
+    freeKept,
+    { reading: record.id, token, provider, model, expires, questions, chart: current.input },
+    now(),
+  );
+  try {
+    await store?.setSetting('freeReadings', freeKept);
+  } catch (error) {
+    console.warn('yuhd: a free reading’s questions could not be kept for another visit', error);
+  }
+}
+
 /** Writes it again with the key; a free reading is written once, its slot spent once its words began. */
 function writeAgain(): void {
   if (asking?.writer.kind === 'own') void write(asking.writer, asking.request);
@@ -929,19 +979,34 @@ function writeAgain(): void {
 
 /**
  * Asks the open reading a follow-up (spec §7): its prompt, the reading and its thread so far, then the question, sent
- * with the reading's own key or the visitor's choice. Written to its end, the answer is kept in the reading's thread;
- * a stopped or failed one is not, and its question waits in the box.
+ * with the reading's own key or the visitor's choice, or for a free reading through the Worker with its token and the
+ * chart it was written from (free-reading spec §2 step 5). Written to its end, the answer is kept in the reading's
+ * thread; a stopped or failed one is not, and its question waits in the box.
  */
 async function ask(question: string): Promise<void> {
   const reading = open;
+  const free = openFree;
   const asking = openAsking;
   const prompt = reading ? promptOf(reading) : null;
-  if (!reading || !asking || prompt === null || forgotten) return;
-  followStop?.abort();
+  if (!reading || prompt === null || forgotten) return;
   const stop = new AbortController();
+  const options = { signal: stop.signal, fetch: fetcher };
+  const turns = conversation(prompt, { reading: reading.text, thread: reading.thread, question });
+  const parts = free
+    ? streamFree(
+        'follow-up',
+        { token: free.token, chart: free.chart, reading: reading.text, thread: reading.thread, question },
+        options,
+      )
+    : asking
+      ? streamReply(adapterFor(asking.preset), endpointFor(asking.preset, asking.key), asking.model, turns, options)
+      : null;
+  if (!parts) return;
+  followStop?.abort();
   followStop = stop;
   const askedAt = now();
   let state = NOT_YET;
+  let refusal: FreeRefusal | null = null;
   let frame = 0;
   const at = askedAt.toISOString();
   followAnswer = { question, at, text: '', live: true, problem: null };
@@ -949,11 +1014,12 @@ async function ask(question: string): Promise<void> {
     frame = 0;
     if (followStop === stop) followAnswer = { question, at, text: state.text, live: true, problem: null };
   };
-  const turns = conversation(prompt, { reading: reading.text, thread: reading.thread, question });
-  const endpoint = endpointFor(asking.preset, asking.key);
-  const options = { signal: stop.signal, fetch: fetcher };
-  for await (const part of streamReply(adapterFor(asking.preset), endpoint, asking.model, turns, options)) {
+  for await (const part of parts) {
     if (followStop !== stop) return;
+    if (part.kind === 'refusal') {
+      refusal = part.refusal;
+      break;
+    }
     state = written(state, part);
     if (!frame) frame = requestAnimationFrame(show);
   }
@@ -970,11 +1036,27 @@ async function ask(question: string): Promise<void> {
   }
   const ended =
     state.ended === 'cut-short' || state.ended === 'refused' || state.ended === 'dropped' ? state.ended : null;
-  const problem =
-    state.ended === 'stopped'
+  const problem: Problem | AnswerEnd | null =
+    state.ended === 'stopped' && !refusal
       ? null
-      : (state.problem ?? (ended ? { kind: ended, said: null } : { kind: 'unavailable' as const, said: null }));
-  followAnswer = { question, at, text: '', live: false, problem };
+      : (state.problem ??
+        (ended ? { kind: ended, said: null } : { kind: refusal ? 'other' : ('unavailable' as const), said: null }));
+  const words = free && problem ? freeAnswerWords(refusal, state.problem, ended, free) : null;
+  followAnswer = { question, at, text: '', live: false, problem, words };
+}
+
+/** A free question's problem in words: the Worker's refusal, the server or provider's trouble, or an early end. */
+function freeAnswerWords(
+  refusal: FreeRefusal | null,
+  problem: Problem | null,
+  ended: AnswerEnd['kind'] | null,
+  free: FreeKept,
+): string {
+  if (refusal) return followUpWords(refusal);
+  if (problem) return freeProblemWords(problem, free.provider);
+  const provider = { name: providerName(free.provider), keyPage: null };
+  if (ended) return answerWords({ kind: ended, said: null }, provider, free.model);
+  return freeProblemWords({ kind: 'unavailable', said: null }, free.provider);
 }
 
 async function chooseOwn(choice: OwnKeyChoice): Promise<void> {
@@ -1134,7 +1216,7 @@ onMount(() => {
       facts={openFacts}
       {place}
       {href}
-      asking={openAsking}
+      asking={openFreeAsking ?? openAsking}
       answer={followAnswer}
       waiting={openWaits}
       onask={(question) => void ask(question)}
@@ -1143,6 +1225,7 @@ onMount(() => {
       {still}
       bind:draft={followDraft}
       unchecked={open.ids === null}
+      closed={openClosed}
     />
   {/if}
 {/snippet}
```

`apps/web/src/lib/reading/free/api.ts` (change):

```diff
diff --git a/apps/web/src/lib/reading/free/api.ts b/apps/web/src/lib/reading/free/api.ts
--- a/apps/web/src/lib/reading/free/api.ts
+++ b/apps/web/src/lib/reading/free/api.ts
@@ -15,8 +15,8 @@ export type FreeStatus = { open: number; next: string | null; paused: boolean; s
  * server it couldn't reach, and `unavailable` stands for an answer that isn't the API's.
  */
 export type FreeRefusal = { kind: string; next?: string; triesLeft?: number };
-/** A verified code's reading: its token, the provider and model that write it, and when its questions close. */
-export type FreeToken = { token: string; provider: FreeProvider; model: string; expires: string };
+/** A verified code's reading: its token, the provider and model that write it, when and how many its questions are. */
+export type FreeToken = { token: string; provider: FreeProvider; model: string; expires: string; questions: number };
 export type FreeAnswer<T> = { ok: true; value: T } | { ok: false; refusal: FreeRefusal };
 /** A part of a free reading's stream: the provider's own, or the Worker's refusal before it began. */
 export type FreePart = ReplyPart | { kind: 'refusal'; refusal: FreeRefusal };
@@ -106,13 +106,14 @@ export async function verifyCode(
   if (!answer.ok) return answer;
   const { value } = answer;
   if (!isRecord(value)) return UNAVAILABLE;
-  const { token, provider, model, expires } = value;
+  const { token, provider, model, expires, questions } = value;
   const shaped =
     typeof token === 'string' &&
     (provider === 'anthropic' || provider === 'openai') &&
     typeof model === 'string' &&
-    typeof expires === 'string';
-  return shaped ? { ok: true, value: { token, provider, model, expires } } : UNAVAILABLE;
+    typeof expires === 'string' &&
+    typeof questions === 'number';
+  return shaped ? { ok: true, value: { token, provider, model, expires, questions } } : UNAVAILABLE;
 }
 
 /**
```

`apps/web/src/lib/reading/free/kept.ts` (new):

```ts
import { isRecord } from '../own-key/adapter.ts';
import type { PromptInput } from '../prompt.ts';
import type { FreeProvider } from './api.ts';

/**
 * A free reading's questions as this device keeps them for their 7 days (free-reading spec §2 step 5): its token, its
 * provider and model, how many questions it allows, and the chart data its reading was written from, which each
 * question sends again, as the Worker answers only about that chart.
 */
export type FreeKept = {
  reading: string;
  token: string;
  provider: FreeProvider;
  model: string;
  expires: string;
  questions: number;
  chart: PromptInput;
};

const open = (entry: FreeKept, now: Date): boolean => Date.parse(entry.expires) > now.getTime();

/** The kept list with this reading's entry in place of any it had, and any past its 7 days let go. */
export function keepFree(list: readonly FreeKept[], entry: FreeKept, now: Date): FreeKept[] {
  return [...list.filter((kept) => kept.reading !== entry.reading && open(kept, now)), entry];
}

/** A reading's entry while its questions are open. */
export function freeKeptFor(list: readonly FreeKept[], reading: string, now: Date): FreeKept | null {
  return list.find((kept) => kept.reading === reading && open(kept, now)) ?? null;
}

function isKept(value: unknown): value is FreeKept {
  if (!isRecord(value)) return false;
  const { reading, token, provider, model, expires, questions, chart } = value;
  return (
    typeof reading === 'string' &&
    typeof token === 'string' &&
    (provider === 'anthropic' || provider === 'openai') &&
    typeof model === 'string' &&
    typeof expires === 'string' &&
    typeof questions === 'number' &&
    isRecord(chart)
  );
}

/** The kept list as the store gave it: entries of the right shape, any past their 7 days left out. */
export function keptFrom(value: unknown, now: Date): FreeKept[] {
  return Array.isArray(value) ? value.filter(isKept).filter((kept) => open(kept, now)) : [];
}
```

`apps/web/src/lib/storage/profiles.ts` (change):

```diff
diff --git a/apps/web/src/lib/storage/profiles.ts b/apps/web/src/lib/storage/profiles.ts
--- a/apps/web/src/lib/storage/profiles.ts
+++ b/apps/web/src/lib/storage/profiles.ts
@@ -2,6 +2,7 @@ import type { BirthInput, ChartEnvelope, ConventionsOverride } from '@yuhd/engin
 import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
 import type { BirthDetails, Resolved } from '../birth/resolve.ts';
 import { conventionsMatch } from '../chart/conventions.ts';
+import type { FreeKept } from '../reading/free/kept.ts';
 import type { OwnKeyChoice } from '../reading/own-key/choice.ts';
 import { newestFirst, type ReadingRecord, WAITING_KEPT } from '../reading/record.ts';
 
@@ -18,7 +19,13 @@ export type Profile = {
   envelope: ChartEnvelope | null;
 };
 /** `ownKey` is read back through `ownKeyChoice`: a provider since taken out of the presets is no choice. */
-export type Settings = { activeProfile: string | null; jyotishStyle: 'south' | 'north'; ownKey: OwnKeyChoice };
+export type Settings = {
+  activeProfile: string | null;
+  jyotishStyle: 'south' | 'north';
+  ownKey: OwnKeyChoice;
+  /** Free readings' tokens and charts, for their questions' 7 days (free-reading spec §2 step 5). */
+  freeReadings: FreeKept[];
+};
 export type ProfileStore = {
   /** False when the browser refused storage: profiles then last only as long as this page. */
   readonly persistent: boolean;
```

`apps/web/worker/free/routes.ts` (change):

```diff
diff --git a/apps/web/worker/free/routes.ts b/apps/web/worker/free/routes.ts
--- a/apps/web/worker/free/routes.ts
+++ b/apps/web/worker/free/routes.ts
@@ -201,7 +201,7 @@ async function verify(request: Request, deps: FreeDeps, secrets: FreeSecrets): P
   }
   const { reading, provider, model, expires } = verified;
   const token = await signToken(secrets.FREE_TOKEN_SECRET, { reading, provider, model, expires });
-  return json(200, { token, provider, model, expires: iso(expires) });
+  return json(200, { token, provider, model, expires: iso(expires), questions: deps.config.followUps });
 }
 
 /** What becomes of a reading or a follow-up once the provider has answered (spec §5). */
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run src/lib/reading/free worker/free/sign-in.test.ts src/components/reading/FollowUps.browser.test.ts src/components/reading/ReadingPage.free.browser.test.ts`
Expected: PASS, `8 passed (8)` files, `120 passed (120)`.

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web
git commit -m "feat(web): a free reading's questions asked through the Worker" -m "The device keeps a free reading's token and the chart it was written from for its questions' 7 days, asks each question with them, and counts the questions left, as many as the Worker says with the token." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: End to end against local stand-ins, and Turnstile in the CSP

**Files:**
- Create: `apps/web/e2e/free-stand-ins.ts`
- Test: `apps/web/e2e/free.spec.ts`
- Modify: `apps/web/playwright.config.ts`
- Modify: `apps/web/src/lib/reading/free/turnstile.ts`
- Test: `apps/web/src/lib/security-headers.test.ts`
- Modify: `apps/web/src/lib/security-headers.ts`
- Test: `apps/web/worker/free/config.test.ts`
- Modify: `apps/web/worker/free/config.ts`

**Interfaces:**
- Consumes: everything above, built; the e2e helpers `cspTest`, `seedProfile`, `SEED_ID`.
- Produces: `TURNSTILE_ORIGIN` (`src/lib/security-headers.ts`) in `script-src` and as `frame-src`; `FREE_PER_DAY` takes 1 to 1440; `e2e/free-stand-ins.ts` (`STAND_IN_PORT` 4431; `/anthropic/messages`, `/emails`, `/sent?to=`, `/turnstile/v0/siteverify`); `playwright.config.ts`'s `FREE_PORT` 4418 and its three web servers.

- [ ] **Step 1: Write the failing tests**

`apps/web/e2e/free-stand-ins.ts` (new):

```ts
import { createServer } from 'node:http';

/**
 * Local stand-ins for what the Worker reaches when free readings are on (free-reading spec §9): Anthropic streaming a
 * short reading, or a short answer to a follow-up; Resend, keeping each email so a test can read its code; and
 * Turnstile's siteverify, passing every check. No real money or email leaves the machine. Run with Node.
 */
export const STAND_IN_PORT = 4431;

const READING = '# The Deer\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧. ';
const ANSWER = 'Saturn waits.';

const event = (name: string, data: unknown): string => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const stream = (text: string): string =>
  [
    event('message_start', { type: 'message_start', message: { id: 'msg_e2e' } }),
    event('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } }),
    event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } }),
    event('message_stop', { type: 'message_stop' }),
  ].join('');

/** The last email sent to each address, as Resend was asked to send it. */
const sent = new Map<string, string>();

if (process.argv[1]?.endsWith('free-stand-ins.ts')) {
  createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const url = new URL(request.url ?? '/', `http://127.0.0.1:${STAND_IN_PORT}`);
    if (url.pathname === '/turnstile/v0/siteverify') {
      response.writeHead(200, { 'content-type': 'application/json' }).end('{"success":true}');
    } else if (url.pathname === '/emails') {
      const email = JSON.parse(body) as { to: string[]; text: string };
      for (const to of email.to) sent.set(to, email.text);
      response.writeHead(200, { 'content-type': 'application/json' }).end('{"id":"email-e2e"}');
    } else if (url.pathname === '/sent') {
      response.writeHead(200, { 'content-type': 'text/plain' }).end(sent.get(url.searchParams.get('to') ?? '') ?? '');
    } else if (url.pathname === '/anthropic/messages') {
      const asked = JSON.parse(body) as { messages: unknown[] };
      response
        .writeHead(200, { 'content-type': 'text/event-stream' })
        .end(stream(asked.messages.length > 1 ? ANSWER : READING));
    } else if (url.pathname === '/') {
      response.writeHead(200).end('stand-ins');
    } else {
      response.writeHead(404).end();
    }
  }).listen(STAND_IN_PORT, '127.0.0.1');
}
```

`apps/web/e2e/free.spec.ts` (new):

```ts
import AxeBuilder from '@axe-core/playwright';
import { type APIRequestContext, expect, type Page, type TestInfo, test } from '@playwright/test';
import { FREE_PORT } from '../playwright.config';
import { STAND_IN_PORT } from './free-stand-ins';
import { cspTest, SEED_ID, seedProfile } from './helpers';

const ENGINE = { timeout: 60_000 };

/** Turnstile's script as a stand-in that passes the check at once, and again after each reset, as the real one may. */
const TURNSTILE = `window.turnstile = {
  render(el, options) { this.options = options; setTimeout(() => options.callback('e2e-pass'), 0); return 'e2e'; },
  reset() { setTimeout(() => this.options.callback('e2e-pass'), 0); },
  remove() {},
};`;

async function standInTurnstile(page: Page): Promise<void> {
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/javascript', body: TURNSTILE }),
  );
}

/** An address and an IP of this test's own, so its holds are its own (one an address, two an IP, a day). */
function visitor(testInfo: TestInfo): { email: string; ip: string } {
  const n = () => Math.floor(Math.random() * 250) + 1;
  const run = `${testInfo.project.name}-${testInfo.workerIndex}-${Date.now()}`;
  return { email: `ana-${run}@example.com`, ip: `10.${n()}.${n()}.${n()}` };
}

/** The six digits Resend's stand-in was asked to send to an address. */
async function codeSentTo(request: APIRequestContext, email: string): Promise<string> {
  let code = '';
  await expect
    .poll(async () => {
      const text = await (
        await request.get(`http://127.0.0.1:${STAND_IN_PORT}/sent?to=${encodeURIComponent(email)}`)
      ).text();
      code = text.match(/\d{6}/)?.[0] ?? '';
      return code;
    })
    .not.toBe('');
  return code;
}

async function openTheMenu(page: Page, testInfo: TestInfo): Promise<{ email: string }> {
  const { email, ip } = visitor(testInfo);
  await page.setExtraHTTPHeaders({ 'CF-Connecting-IP': ip });
  await standInTurnstile(page);
  await seedProfile(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled(ENGINE);
  return { email };
}

test.describe('free readings, switched on against local stand-ins (free-reading spec §9)', () => {
  // The site's service worker fetches for the page, past Playwright's routes, so the real Turnstile would load.
  test.use({ baseURL: `http://localhost:${FREE_PORT}`, serviceWorkers: 'block' });

  cspTest(
    'writes a free reading through the Worker, and answers a question about it, under the site’s policy',
    async ({ page, request, cspViolations }, testInfo) => {
      // #given the menu with free readings open
      const { email } = await openTheMenu(page, testInfo);
      await expect(page.getByText('A free reading is open now.')).toBeVisible();
      // #when the visitor asks for a code, enters it, and asks a question of the reading
      await page.getByRole('button', { name: 'Ask for a free reading' }).click();
      await page.getByLabel('Your email').fill(email);
      await page.getByRole('button', { name: 'Send me a code' }).click();
      await expect(page.getByLabel('The code')).toBeVisible();
      await page.getByLabel('The code').fill(await codeSentTo(request, email));
      await page.getByRole('button', { name: 'Write my reading' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
      await expect(page.getByText(/written free by Claude Opus 5\.5/)).toBeVisible();
      await page.getByRole('button', { name: 'Your questions', exact: true }).click();
      await page.getByRole('textbox', { name: 'Ask about this reading' }).fill('And Saturn?');
      await page.getByRole('button', { name: 'Ask', exact: true }).click();
      // #then the reading and its answer are kept, with nothing the policy blocked
      await expect(page.getByRole('main').getByText('Saturn waits.')).toBeVisible();
      expect(cspViolations).toEqual([]);
    },
  );

  test('the free path, opened, has no accessibility violations', async ({ page }, testInfo) => {
    await openTheMenu(page, testInfo);
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await expect(page.getByLabel('Your email')).toBeVisible();
    const results = await new AxeBuilder({ page }).include('.free').analyze();
    expect(results.violations).toEqual([]);
  });
});

test('shows no free path while free readings are switched off', async ({ page }) => {
  await seedProfile(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled(ENGINE);
  await expect(page.getByText('Or have it written here, free')).toHaveCount(0);
});
```

`apps/web/playwright.config.ts` (change):

```diff
diff --git a/apps/web/playwright.config.ts b/apps/web/playwright.config.ts
--- a/apps/web/playwright.config.ts
+++ b/apps/web/playwright.config.ts
@@ -1,7 +1,35 @@
+import { mkdtempSync } from 'node:fs';
+import { tmpdir } from 'node:os';
+import { join } from 'node:path';
 import { defineConfig, devices } from '@playwright/test';
+import { STAND_IN_PORT } from './e2e/free-stand-ins';
 
 // A port of our own: a shared :3000 has been taken by a sibling app before and silently served the wrong site.
 const PORT = 4417;
+/** The site again with free readings on, against local stand-ins (free-reading spec §9); e2e/free.spec.ts runs here. */
+export const FREE_PORT = 4418;
+const STAND_INS = `http://127.0.0.1:${STAND_IN_PORT}`;
+// Each run starts with an empty ledger; the workers that load this file again keep the runner's.
+process.env['YUHD_FREE_STATE'] ??= mkdtempSync(join(tmpdir(), 'yuhd-free-e2e-'));
+const FREE_VARS: Record<string, string> = {
+  FREE_ENABLED: 'true',
+  // One slot a minute, so one is open at almost any time a run starts.
+  FREE_PER_DAY: '1440',
+  // Cloudflare's always-passing test site key; the page's Turnstile is a stand-in too.
+  TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
+  ANTHROPIC_BASE: `${STAND_INS}/anthropic`,
+  RESEND_BASE: STAND_INS,
+  TURNSTILE_BASE: STAND_INS,
+  ANTHROPIC_API_KEY: 'sk-ant-e2e',
+  OPENAI_API_KEY: 'sk-openai-e2e',
+  TURNSTILE_SECRET: 'turnstile-e2e',
+  RESEND_API_KEY: 're_e2e',
+  FREE_TOKEN_SECRET: 'token-e2e',
+  FREE_EMAIL_PEPPER: 'pepper-e2e',
+};
+const freeVars = Object.entries(FREE_VARS)
+  .map(([name, value]) => `--var ${name}:${value}`)
+  .join(' ');
 
 export default defineConfig({
   testDir: './e2e',
@@ -9,12 +37,21 @@ export default defineConfig({
   retries: process.env['CI'] ? 1 : 0,
   // The keyboard test types a date in the order en-US date inputs expect.
   use: { baseURL: `http://localhost:${PORT}`, locale: 'en-US' },
-  webServer: {
-    command: `pnpm exec wrangler dev --port ${PORT} --ip 127.0.0.1`,
-    url: `http://localhost:${PORT}/`,
-    reuseExistingServer: false,
-    timeout: 60_000,
-  },
+  webServer: [
+    {
+      command: `pnpm exec wrangler dev --port ${PORT} --ip 127.0.0.1`,
+      url: `http://localhost:${PORT}/`,
+      reuseExistingServer: false,
+      timeout: 60_000,
+    },
+    { command: 'node e2e/free-stand-ins.ts', url: `${STAND_INS}/`, reuseExistingServer: false, timeout: 30_000 },
+    {
+      command: `pnpm exec wrangler dev --port ${FREE_PORT} --ip 127.0.0.1 --inspector-port 9341 --persist-to ${process.env['YUHD_FREE_STATE']} ${freeVars}`,
+      url: `http://localhost:${FREE_PORT}/`,
+      reuseExistingServer: false,
+      timeout: 60_000,
+    },
+  ],
   projects: [
     { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
     { name: 'phone-webkit', use: { ...devices['iPhone 13'] } },
```

`apps/web/src/lib/security-headers.test.ts` (change):

```diff
diff --git a/apps/web/src/lib/security-headers.test.ts b/apps/web/src/lib/security-headers.test.ts
--- a/apps/web/src/lib/security-headers.test.ts
+++ b/apps/web/src/lib/security-headers.test.ts
@@ -1,6 +1,6 @@
 import { describe, expect, it } from 'vitest';
 import { presetOrigins } from './reading/own-key/presets.ts';
-import { ANALYTICS_ORIGIN, contentSecurityPolicy, SECURITY_HEADERS } from './security-headers.ts';
+import { ANALYTICS_ORIGIN, contentSecurityPolicy, SECURITY_HEADERS, TURNSTILE_ORIGIN } from './security-headers.ts';
 
 describe('content security policy', () => {
   it('allows the engine, Umami and nothing inline by default', () => {
@@ -22,10 +22,21 @@ describe('content security policy', () => {
 
   it('quotes inline hashes into script-src and style-src', () => {
     const csp = contentSecurityPolicy({ scripts: ['sha256-abc='], styles: ['sha256-def='] });
-    expect(csp).toContain(`script-src 'self' 'wasm-unsafe-eval' ${ANALYTICS_ORIGIN} 'sha256-abc='`);
+    expect(csp).toContain(`script-src 'self' 'wasm-unsafe-eval' ${ANALYTICS_ORIGIN} ${TURNSTILE_ORIGIN} 'sha256-abc='`);
     expect(csp).toContain("style-src 'self' 'sha256-def='");
   });
 
+  it('lets Turnstile’s script run and its check’s frame load, and no other frame (free-reading spec §6)', () => {
+    const rules = contentSecurityPolicy().split('; ');
+    expect([
+      rules
+        .find((rule) => rule.startsWith('script-src '))
+        ?.split(' ')
+        .includes(TURNSTILE_ORIGIN),
+      rules.find((rule) => rule.startsWith('frame-src ')),
+    ]).toEqual([true, `frame-src ${TURNSTILE_ORIGIN}`]);
+  });
+
   it('sets HSTS without includeSubDomains and no referrer', () => {
     expect(SECURITY_HEADERS['Strict-Transport-Security']).toBe('max-age=31536000');
     expect(SECURITY_HEADERS['Referrer-Policy']).toBe('no-referrer');
```

`apps/web/worker/free/config.test.ts` (change):

```diff
diff --git a/apps/web/worker/free/config.test.ts b/apps/web/worker/free/config.test.ts
--- a/apps/web/worker/free/config.test.ts
+++ b/apps/web/worker/free/config.test.ts
@@ -31,9 +31,13 @@ describe('freeConfig', () => {
     expect([config.openai.model, config.anthropic.effort]).toEqual(['gpt-6.2-sol', 'high']);
   });
 
-  it('refuses a daily count that is not a whole number from 1 to 24, naming the variable', () => {
+  it('takes up to one slot a minute, as the end-to-end tests run it', () => {
+    expect(freeConfig({ FREE_PER_DAY: '1440' }).perDay).toBe(1440);
+  });
+
+  it('refuses a daily count that is not a whole number from 1 to 1440, naming the variable', () => {
     expect(() => freeConfig({ FREE_PER_DAY: '0' })).toThrow(
-      'FREE_PER_DAY is "0": it must be a whole number from 1 to 24',
+      'FREE_PER_DAY is "0": it must be a whole number from 1 to 1440',
     );
   });
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run src/lib/security-headers.test.ts worker/free/config.test.ts; pnpm build > /dev/null 2>&1 && pnpm exec playwright test e2e/free.spec.ts`
Expected: FAIL, `4 failed | 9 passed (13)` in the unit tests (the daily range, the inline hashes now after Turnstile's origin, Turnstile in the policy), and the build then stops at its type check, as `security-headers.test.ts` imports `TURNSTILE_ORIGIN`, not yet written, so the e2e spec doesn't run. (Built without the CSP change, the e2e spec's free flow fails in all three projects: `3 failed | 6 passed`.)

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/free/turnstile.ts` (change):

```diff
diff --git a/apps/web/src/lib/reading/free/turnstile.ts b/apps/web/src/lib/reading/free/turnstile.ts
--- a/apps/web/src/lib/reading/free/turnstile.ts
+++ b/apps/web/src/lib/reading/free/turnstile.ts
@@ -1,5 +1,7 @@
+import { TURNSTILE_ORIGIN } from '../../security-headers.ts';
+
 /** Turnstile's script, rendered explicitly: it loads only when the visitor opens the free path (free-reading spec §6). */
-export const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
+export const TURNSTILE_SCRIPT = `${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit`;
 
 /** Turnstile's API, as much of it as the page uses (Cloudflare's explicit rendering). */
 type TurnstileApi = {
```

`apps/web/src/lib/security-headers.ts` (change):

```diff
diff --git a/apps/web/src/lib/security-headers.ts b/apps/web/src/lib/security-headers.ts
--- a/apps/web/src/lib/security-headers.ts
+++ b/apps/web/src/lib/security-headers.ts
@@ -2,19 +2,22 @@ import { presetOrigins } from './reading/own-key/presets.ts';
 
 export const ANALYTICS_ORIGIN = 'https://analytics.walktalkmeditate.org';
 export const UMAMI_WEBSITE_ID = 'eb1b5920-d138-4b0a-b110-8b5ab11bc090';
+/** Turnstile's origin (free-reading spec §6): its script, loaded only when the free path opens, and its check's frame. */
+export const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';
 
 export type InlineHashes = { scripts: readonly string[]; styles: readonly string[] };
 
 /**
  * The site's one Content Security Policy (spec section 7.2), with the build's inline hashes when there are any. The
  * page may connect to itself, Umami, and the own-key providers' origins, built from the presets file so the two can't
- * drift apart (3b spec §7).
+ * drift apart (3b spec §7); it may run Turnstile's script and frame its check, and frame nothing else.
  */
 export function contentSecurityPolicy(inline: InlineHashes = { scripts: [], styles: [] }): string {
   const quoted = (hashes: readonly string[]): string => hashes.map((hash) => ` '${hash}'`).join('');
   return [
     "default-src 'self'",
-    `script-src 'self' 'wasm-unsafe-eval' ${ANALYTICS_ORIGIN}${quoted(inline.scripts)}`,
+    `script-src 'self' 'wasm-unsafe-eval' ${ANALYTICS_ORIGIN} ${TURNSTILE_ORIGIN}${quoted(inline.scripts)}`,
+    `frame-src ${TURNSTILE_ORIGIN}`,
     "worker-src 'self'",
     ['connect-src', "'self'", ANALYTICS_ORIGIN, ...presetOrigins()].join(' '),
     "img-src 'self' data:",
```

`apps/web/worker/free/config.ts` (change):

```diff
diff --git a/apps/web/worker/free/config.ts b/apps/web/worker/free/config.ts
--- a/apps/web/worker/free/config.ts
+++ b/apps/web/worker/free/config.ts
@@ -70,7 +70,8 @@ export function freeConfig(vars: FreeVars): FreeConfig {
   }
   return {
     enabled: vars.FREE_ENABLED === 'true',
-    perDay: whole('FREE_PER_DAY', vars.FREE_PER_DAY, 8, 1, 24),
+    // Up to one a minute: the end-to-end tests run that many, so a slot is open at almost any time of day.
+    perDay: whole('FREE_PER_DAY', vars.FREE_PER_DAY, 8, 1, 1440),
     followUps: whole('FREE_FOLLOW_UPS', vars.FREE_FOLLOW_UPS, 3, 0, 10),
     anthropic: {
       model: vars.FREE_ANTHROPIC_MODEL || 'claude-opus-5-5',
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run src/lib/security-headers.test.ts worker/free/config.test.ts; pnpm build > /dev/null 2>&1 && pnpm exec playwright test e2e/free.spec.ts`
Expected: PASS, `13 passed (13)` in the unit tests, then the e2e spec `9 passed` (three tests in each of desktop-chromium, phone-webkit and phone-chromium).

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web
git commit -m "test(web): free readings end to end against local stand-ins, and Turnstile in the policy" -m "A second wrangler dev with free readings on runs the whole flow against stand-ins for Anthropic, Resend and Turnstile's siteverify, under the site's policy, which now lets Turnstile's script run and its check's frame load." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: The footer, PRODUCT.md, the overview and the setup words

**Files:**
- Modify: `PRODUCT.md`
- Modify: `README.md`
- Test: `apps/web/e2e/free.spec.ts`
- Modify: `apps/web/src/components/SiteFooter.astro`
- Modify: `docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md`
- Modify: `docs/superpowers/specs/2026-12-18-yuhd-site-3a-design.md`
- Modify: `docs/superpowers/specs/2026-12-23-yuhd-free-reading-design.md`

**Interfaces:**
- Consumes: Task 6's e2e servers.
- Produces: the footer's data note; PRODUCT.md's and the overview's free path; spec §7's `TURNSTILE_SITE_KEY` and `FREE_PER_DAY` rows and §10's setup words; the README's setup paragraph.

- [ ] **Step 1: Write the failing tests**

`apps/web/e2e/free.spec.ts` (change):

```diff
diff --git a/apps/web/e2e/free.spec.ts b/apps/web/e2e/free.spec.ts
--- a/apps/web/e2e/free.spec.ts
+++ b/apps/web/e2e/free.spec.ts
@@ -94,3 +94,14 @@ test('shows no free path while free readings are switched off', async ({ page })
   await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled(ENGINE);
   await expect(page.getByText('Or have it written here, free')).toHaveCount(0);
 });
+
+test('says in the footer that a chart leaves the device only for a free reading (free-reading spec §1.2)', async ({
+  page,
+}) => {
+  await page.goto('/');
+  await expect(
+    page.getByText(
+      'We count page visits with Umami, without cookies. Your birth details stay on your device unless you ask for a free reading; then your chart passes through our server to write it, and isn’t kept.',
+    ),
+  ).toBeVisible();
+});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm build > /dev/null 2>&1 && pnpm exec playwright test e2e/free.spec.ts -g footer`
Expected: FAIL, `3 failed`: the footer test in each project still finds the old data note.

- [ ] **Step 3: Write the code**

`PRODUCT.md` (change):

```diff
diff --git a/PRODUCT.md b/PRODUCT.md
--- a/PRODUCT.md
+++ b/PRODUCT.md
@@ -19,7 +19,7 @@ Astro. The site builds to static output served by Cloudflare Workers with static
 
 ## Product Purpose
 
-yuhd reads a person's birth moment through three traditions at once: Jyotish (Vedic astrology), Human Design and BaZi (Four Pillars). The charts are computed in the visitor's browser and their data stays there. The AI reading is optional and runs through one of three paths: copy the prompt into any AI chat, use your own AI provider key, or one of a few free daily readings that yuhd pays for.
+yuhd reads a person's birth moment through three traditions at once: Jyotish (Vedic astrology), Human Design and BaZi (Four Pillars). The charts are computed in the visitor's browser and their data stays there, unless the visitor asks for a free reading: then the chart passes through yuhd's server to write it, and isn't kept. The AI reading is optional and runs through one of three paths: copy the prompt into any AI chat, use your own AI provider key, or one of a few free daily readings that yuhd pays for.
 
 Success means:
 
@@ -61,7 +61,7 @@ Success means:
 
 **Terminology:** _chart envelope_ (the versioned chart JSON), _conventions_, _sensitivity window_, _ticks_ (reading menu choices, at most 3), _voice_ (gentle, straight talk, poetic), _the three paths_ (copy, your own key, free reading), _follow-ups_ (a reading's questions and answers, on its last page "Your questions"), _stopped early_ (a reading kept before its end), _citation tags_ such as `⟦hd:gate:34.2⟧`, _paste-back_, _keepsake_, _profile_.
 
-**Undecided:** which "yu" glyph is the mark (ゆ, 宇 or 結; phase 2); Vimshottari year length and repository layout (phase 1); free-path effort level and output length (phase 4).
+**Undecided:** which "yu" glyph is the mark (ゆ, 宇 or 結; phase 2); Vimshottari year length and repository layout (phase 1); free-path effort level (phase 4: the evals set it before free readings are switched on).
 
 ## Brand Commitments
```

`README.md` (change):

~~~~diff
diff --git a/README.md b/README.md
--- a/README.md
+++ b/README.md
@@ -30,7 +30,7 @@ pnpm --filter @yuhd/web checklist:own-key  # the own-key checklist's terminal ha
 pnpm --filter @yuhd/web update:disposable  # refresh the disposable-email blocklist free readings refuse
 ```
 
-Free readings are switched off (`FREE_ENABLED` in `apps/web/wrangler.jsonc`) until their setup is done ([spec §10](docs/superpowers/specs/2026-12-23-yuhd-free-reading-design.md)): a Resend sending domain, a Turnstile widget, two provider keys with monthly caps, and six Worker secrets set with `wrangler secret put`. Locally, `wrangler dev` reads them from a git-ignored `apps/web/.dev.vars`.
+Free readings are switched off (`FREE_ENABLED` in `apps/web/wrangler.jsonc`) until their setup is done ([spec §10](docs/superpowers/specs/2026-12-23-yuhd-free-reading-design.md)): a Resend sending domain, a Turnstile widget (its public site key as `TURNSTILE_SITE_KEY` in `wrangler.jsonc`), two provider keys with monthly caps, and six Worker secrets set with `wrangler secret put`. The end-to-end tests run the free path against local stand-ins (`apps/web/e2e/free-stand-ins.ts`), on a second `wrangler dev` with free readings on. Locally, `wrangler dev` reads them from a git-ignored `apps/web/.dev.vars`.
 
 The design starts with the [v1 overview](docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md); each phase has its own spec in [`docs/superpowers/specs`](docs/superpowers/specs).
~~~~

`apps/web/src/components/SiteFooter.astro` (change):

```diff
diff --git a/apps/web/src/components/SiteFooter.astro b/apps/web/src/components/SiteFooter.astro
--- a/apps/web/src/components/SiteFooter.astro
+++ b/apps/web/src/components/SiteFooter.astro
@@ -9,7 +9,10 @@ const known = commit !== 'unknown';
   <p>yuhd · one sky, three readings</p>
   <p><a href="/profiles">Your profiles</a> · <a href="/saints-and-sages">Saints &amp; Sages</a></p>
   <slot />
-  <p>We count page visits with Umami, without cookies. Your birth details are never sent.</p>
+  <p>
+    We count page visits with Umami, without cookies. Your birth details stay on your device unless you ask for a free
+    reading; then your chart passes through our server to write it, and isn’t kept.
+  </p>
   <p>Place data from <a href="https://www.geonames.org/">GeoNames</a> (CC BY 4.0).</p>
   <p>
     Open source under AGPL-3.0.{' '}
```

`docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md` (change):

```diff
diff --git a/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md b/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md
--- a/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md
+++ b/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md
@@ -182,14 +182,14 @@ The result is shown in plain words, for example: "your HD type holds if your bir
    - **Keys** are held in memory by default. "Remember on this device" is opt-in, with a warning.
    - **Follow-ups** are unlimited, on the reading's last page, "Your questions".
    - **Built** in phase 3b Part 2 (plans 2a to 2c, 2026-12-23): the reading streams into the book with Stop, a reading stopped early can be kept and is marked so, and each provider is checked with one real reading before it ships (`docs/superpowers/checklists/2026-12-23-readings-own-key.md`).
-3. **Free reading.**
-   - **Data note:** the chart passes through our Worker to Anthropic and is not stored. The Worker keeps a hashed email and a date.
-   - **Release schedule:** 3 readings a day, released one each at 00:00, 08:00 and 16:00 UTC. Up to 3 follow-ups each. One free reading per email per 30 days. Disposable email domains are blocked.
-   - **Sign-in:** a sign-in code goes out only after the Turnstile check passes and only when a slot is open. Otherwise the page shows the next opening time, which protects the Resend free tier.
-   - **Model:** Claude Opus 5.5, streaming, adaptive thinking, with server-side refusal fallbacks enabled. Effort is tuned with evals.
+3. **Free reading** (changed by the free-reading spec, `2026-12-23-yuhd-free-reading-design.md`, which governs).
+   - **Data note:** the chart passes through our Worker to Anthropic or OpenAI, which writes the reading under its API terms, and is not stored. The Worker keeps a hashed email and a date.
+   - **Release schedule:** 8 readings a day across two server keys, one Anthropic and one OpenAI, alternating; one slot every three hours from 00:00 UTC, each open until taken that day. Up to 3 follow-ups each, for 7 days. One free reading per email per 30 days. Disposable email domains are blocked.
+   - **Sign-in:** a sign-in code goes out only after the Turnstile check passes and only when a slot is open, and holds that slot for 10 minutes. Otherwise the page shows the next opening time, which protects the Resend free tier. Whether an address has had its free reading is told only to that address, by email.
+   - **Model:** Claude Opus 5.5, streaming, with server-side refusal fallbacks, its effort set by the evals; the OpenAI model is the one the evals choose. The Worker builds every prompt, so the keys can only ever write a yuhd reading.
    - **Follow-ups** are counted by a signed token. The browser re-sends the context, so the server stores no reading.
-   - **"Email me my reading"** is opt-in.
-   - **Who can change limits:** only the operator can change the limits, through Worker configuration. A monthly spend cap set in the Anthropic console backs them up.
+   - **"Email me my reading"** is left out: the reading is kept on the device and can be printed or copied.
+   - **Who can change limits:** only the operator can change the limits, through Worker configuration. A monthly spend cap in each provider's console backs them up.
 
 **Content Security Policy.** `connect-src` allows only:
 - the site's own origin;
```

`docs/superpowers/specs/2026-12-18-yuhd-site-3a-design.md` (change):

```diff
diff --git a/docs/superpowers/specs/2026-12-18-yuhd-site-3a-design.md b/docs/superpowers/specs/2026-12-18-yuhd-site-3a-design.md
--- a/docs/superpowers/specs/2026-12-18-yuhd-site-3a-design.md
+++ b/docs/superpowers/specs/2026-12-18-yuhd-site-3a-design.md
@@ -261,7 +261,7 @@ A `BroadcastChannel` keeps open tabs in step when a profile is added, renamed or
 - **Caching:** `/engine/*` and `/_astro/*` are `public, max-age=31536000, immutable`; HTML revalidates on every visit.
 - A Cloudflare Compression Rule covers `*.se1` under `/engine/`.
 
-**Umami.** The existing script from `analytics.walktalkmeditate.org` with the existing website ID, deferred, with `data-exclude-search="true"`, `data-exclude-hash="true"` and `data-do-not-track="true"`. Page views only, no custom events. The site's data note says: "We count page visits with Umami, without cookies. Your birth details are never sent."
+**Umami.** The existing script from `analytics.walktalkmeditate.org` with the existing website ID, deferred, with `data-exclude-search="true"`, `data-exclude-hash="true"` and `data-do-not-track="true"`. Page views only, no custom events. The site's data note says: "We count page visits with Umami, without cookies. Your birth details stay on your device unless you ask for a free reading; then your chart passes through our server to write it, and isn't kept." (changed by the free-reading spec, 2026-12-23)
 
 ### 7.3 Deploys
```

`docs/superpowers/specs/2026-12-23-yuhd-free-reading-design.md` (change):

```diff
diff --git a/docs/superpowers/specs/2026-12-23-yuhd-free-reading-design.md b/docs/superpowers/specs/2026-12-23-yuhd-free-reading-design.md
--- a/docs/superpowers/specs/2026-12-23-yuhd-free-reading-design.md
+++ b/docs/superpowers/specs/2026-12-23-yuhd-free-reading-design.md
@@ -116,14 +116,14 @@ Only the operator changes these, as Worker configuration.
 | Name | Kind | Value |
 |---|---|---|
 | `FREE_ENABLED` | var | `"false"` until the setup (§10) is done; while false, status says unavailable, the page hides the free path and the API refuses |
-| `FREE_PER_DAY` | var | `"8"` |
+| `FREE_PER_DAY` | var | `"8"` (1 to 1440; the end-to-end tests run 1440, one a minute, so a slot is open whenever they start) |
 | `FREE_FOLLOW_UPS` | var | `"3"` |
 | `FREE_ANTHROPIC_MODEL` | var | `"claude-opus-5-5"` |
 | `FREE_ANTHROPIC_EFFORT` | var | `"medium"` or `"high"`, from the evals |
 | `FREE_OPENAI_MODEL` | var | `""` until the evals choose; then `"gpt-6.2-sol"` or `"gpt-6.3-astra"` |
 | `FREE_EMAIL_FROM` | var | the sender, on the verified domain (for example `yuhd <code@yuhd.com>`) |
 | `ANTHROPIC_BASE`, `OPENAI_BASE`, `RESEND_BASE`, `TURNSTILE_BASE` | var | the real endpoints by default; local stand-ins in end-to-end tests |
-| `PUBLIC_TURNSTILE_SITE_KEY` | build | Turnstile's site key (public) |
+| `TURNSTILE_SITE_KEY` | var | Turnstile's site key (public), set in `wrangler.jsonc`; the status gives it to the page, so switching on needs no rebuild (plan 4b's ruling, in place of a build-time `PUBLIC_TURNSTILE_SITE_KEY`) |
 | `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `TURNSTILE_SECRET`, `RESEND_API_KEY`, `FREE_TOKEN_SECRET`, `FREE_EMAIL_PEPPER` | secret | set with `wrangler secret put` |
 
 The Durable Object class is declared in `wrangler.jsonc`'s `exports`, with SQLite storage, and bound as `FREE_LEDGER`.
@@ -142,9 +142,9 @@ An extension of the reading book's world, not a new one: the free path joins the
 ## 10. Setup (the maintainer, outside the repository)
 
 1. **Resend:** an account; yuhd.com verified as a sending domain (its DNS records in Cloudflare); an API key.
-2. **Turnstile:** a widget for yuhd.com; its site key into the build, its secret as a Worker secret.
+2. **Turnstile:** a widget for yuhd.com; its site key as `TURNSTILE_SITE_KEY` in `wrangler.jsonc`'s vars, its secret as a Worker secret.
 3. **Provider keys:** an Anthropic key in a workspace with a $100 monthly spend limit; an OpenAI project key with a $100 monthly budget.
-4. **Secrets:** the six secrets of §7, each with `wrangler secret put`; then `FREE_ENABLED` to `"true"`.
+4. **Secrets:** the six secrets of §7, each with `wrangler secret put`; then `FREE_ENABLED` to `"true"` in `wrangler.jsonc`, deployed like any change.
 
 ## 11. Build order
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm build > /dev/null 2>&1 && pnpm exec playwright test e2e/free.spec.ts -g footer`
Expected: PASS, `3 passed`.

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web PRODUCT.md README.md docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md docs/superpowers/specs/2026-12-18-yuhd-site-3a-design.md docs/superpowers/specs/2026-12-23-yuhd-free-reading-design.md
git commit -m "docs: the footer and the documents say a chart leaves the device only for a free reading" -m "The footer, PRODUCT.md and the overview follow the free-reading spec; the spec's configuration names Turnstile's site key as a Worker variable, and the README says how the end-to-end tests run the free path." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 8: The finish: design review, motion review, DESIGN.md (controller task)

Not dispatched to an implementer: the executor runs the Impeccable finish with the built free path, as plan 2's Task 7 did. Spec §8: "the build ends with the design finish review and the motion review, and `DESIGN.md` and its sidecar updated from what shipped."

- [ ] **Step 1: Capture**

Build (`pnpm --filter @yuhd/web build`), then in `apps/web` start the stand-ins (`node e2e/free-stand-ins.ts`) and the site with free readings on, as the e2e config does (`pnpm exec wrangler dev --port 4420 --persist-to` a fresh temporary directory, with each of `playwright.config.ts`'s `FREE_VARS` as a `--var NAME:value` flag). With a capture spec of the scratchpad's own (an uncommitted `e2e/zz-capture.spec.ts`: seed the profile, stand in for Turnstile's script, block service workers, and route `/api/free/status` where a state needs it), capture at 1440 and 390, settled (`?still`) and in motion: the menu's foot with a free reading open; with none open ("The next opens at …"); paused; the email with its note; the code with its line; a code refusal; a held reading with "Write it again"; a free reading being written ("Being written by Claude Opus 5.5, free."); the kept reading's line ("written free by"); "Your questions" with its count; and a free reading's questions closed. Run `.claude/skills/impeccable/scripts/impeccable detect --json` on `FreePath.svelte`, `FollowUps.svelte` and `ReadingPage.svelte`.

- [ ] **Step 2: The finish review**

Spawn `impeccable-finish-reviewer` with the request (spec §2 and §8), the approved own-key comps (`docs/design/3b-own-key/`, their README's eleven decisions) and the reading comps they sit in (`docs/design/3b-reading/`), the surface (`apps/web/src/components/reading/FreePath.svelte` in the menu's foot), the captures, the detector's findings and `craft-floor.md`. Act on its disposition word; fix rounds as the Impeccable playbook says (at most two rounds; then the maintainer chooses between shipping and another round). Each visual fix is recaptured, and a fix of behavior gets its browser test first.

- [ ] **Step 3: The motion review**

Spawn `impeccable-motion-reviewer` with captures of the free path opening, Send me a code giving way to the code, a verified code opening the book as it fills, and a reading that couldn't start coming back held, each also under reduced motion. Act on its findings as Step 2.

- [ ] **Step 4: DESIGN.md and its sidecar**

Spawn `impeccable-documenter` with the project root, the shipped page, the direction contract and PRODUCT.md: an extension of an established world, so it adds the free path (its status line, the email and code fields, Turnstile's place, the held reading, the free writing line, the question count) to `DESIGN.md` and checks the rest against the incumbent system. Then restamp the sidecar: `.claude/skills/impeccable/scripts/impeccable design-sidecar stamp`.

- [ ] **Step 5: Gates and commit**

Run: `pnpm lint && pnpm --filter @yuhd/web check && pnpm --filter @yuhd/web test && pnpm --filter @yuhd/web build && pnpm --filter @yuhd/web e2e`
Expected: all green (the full e2e suite on the three projects, the free spec on its own Worker).

```bash
git add -A apps/web DESIGN.md .claude/skills/impeccable
git commit -m "docs: DESIGN.md follows the free path" -m "The finish and motion reviews' fixes, and DESIGN.md with the free path's status, email and code, the held reading, the free writing line and the question count." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## After the last task

Run the gates on the whole branch: `pnpm lint` (Biome; the untracked `tt*.json` files at the repo root predate this work), `pnpm --filter @yuhd/web check`, `pnpm --filter @yuhd/web test`, `pnpm --filter @yuhd/web build`, `pnpm --filter @yuhd/web e2e`, and `pnpm --filter @yuhd/web lighthouse` (the reading page now asks for the free status on load; Turnstile never loads there). Then the final review as the executing skill says (the whole branch, on the most capable model), its fixes, and the finishing-a-development-branch menu.

Deploying this plan changes one thing a visitor sees: the footer's words. With `FREE_ENABLED` false the status answers unavailable and the page shows no free path.

Then, with the maintainer: the paid evals (`eval:readings --anthropic=claude-opus-5-5 --effort=medium,high`, then `--openai=gpt-6.2-sol,gpt-6.3-astra`) set `FREE_ANTHROPIC_EFFORT` and `FREE_OPENAI_MODEL`; the setup of spec §10 (with `TURNSTILE_SITE_KEY` in `wrangler.jsonc`, and the OpenAI project's budget a hard limit); one live free reading per provider; then `FREE_ENABLED` on.
