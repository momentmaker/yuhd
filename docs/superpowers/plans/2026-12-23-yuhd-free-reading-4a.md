# yuhd free readings, plan 4a of 2: the Worker — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. The maintainer chose native execution (superpowers:executing-plans).

**Goal:** The Worker side of free readings: eight slots a day kept in a SQLite Durable Object, the `/api/free/` routes (status, code, verify, reading, follow-up), Claude and OpenAI asked with the server's keys on a prompt the Worker builds, and the eval harness's options for choosing Claude's effort and the OpenAI model, all shipped switched off (`FREE_ENABLED` false).

**Architecture:** Plain modules under `apps/web/worker/free/` (config, schedule, email, crypto, a ledger over a small `Sql` interface, request checks, providers, routes), tested in node against an in-memory `node:sqlite` with Turnstile, Resend and the providers faked. A thin Durable Object class wraps the ledger, and a separate Wrangler entry keeps the Cloudflare runtime out of the tests. The Worker builds every prompt with the site's own `buildPrompt` and asks each provider through the own-key adapters' request builders, passing the provider's stream back unchanged.

**Tech Stack:** Cloudflare Workers and Durable Objects (SQLite storage, RPC), Wrangler 4.176, TypeScript, Vitest 5 (node project), `node:sqlite` in tests, Web Crypto, the Anthropic SDK in the eval harness.

**Spec:** `docs/superpowers/specs/2026-12-23-yuhd-free-reading-design.md` (binding): §3 the API, §4 the ledger, §5 calling the providers, §6 privacy and security, §7 configuration, §9 the evals' harness, §11 build order (this is its plan 4a; plan 4b, the page, follows).

## Global Constraints

- Eight slots a UTC day, one every three hours from 00:00 UTC; a slot not taken stays open that day and never carries into the next (spec §1.1).
- Even slots go to Claude; odd slots to OpenAI once `FREE_OPENAI_MODEL` is set and OpenAI isn't resting; otherwise to Claude (spec §4).
- A code holds its slot 10 minutes and allows 5 tries; one hold a UTC day per email, two per IP; one free reading per email per 30 days; 3 follow-ups for 7 days (spec §2, §4).
- Claude: `claude-opus-5-5`, streaming, 16,000 output tokens, `output_config.effort` set explicitly (`FREE_ANTHROPIC_EFFORT`, default `medium`), `fallbacks: "default"` with beta `server-side-fallback-2026-07-01`, top-level `cache_control`. OpenAI: streaming, `max_completion_tokens` 16,000 (spec §5).
- A spend cap (Anthropic 429 `enforced_spend_limit_reached` or 402 `billing_error`; OpenAI 429 `insufficient_quota`) rests that provider an hour and hands the slot back (spec §5).
- Request limits: the body 256 KB, a question 600 characters, the reading 40,000, the thread 6 turns (spec §3).
- No birth data, prompt or reading text is stored; an email only as an HMAC under `FREE_EMAIL_PEPPER`; the Worker's logging stays off (spec §6).
- Posts only from the site's own `Origin`; no CORS headers; every refusal carries a `kind` (spec §3).
- Ships with `FREE_ENABLED` `"false"`; secrets only by `wrangler secret put`, and locally from a git-ignored `apps/web/.dev.vars` (spec §7).
- Commit messages: no backticks, double quotes or `$`; each ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A provider stream that goes silent before any words** (a hung connection, or the Worker cut off before its read-along reports): a person expects the slot back, not spent. The ledger hands back a reading begun but silent for 10 minutes; pinned in Task 3 ("hands back the slot of a reading begun but silent for 10 minutes").
2. **A provider answering 200 with a page that isn't an event stream** (a proxy's error page): a person expects a failure that can be tried again, not a spent slot. Pinned in Task 4 ("says a reply failed when the provider answers with a page that isn't an event stream").
3. **Code requests with no `CF-Connecting-IP`** (local development and end-to-end tests): they share one IP's two holds a day. Pinned in Task 6 ("counts code requests that carry no IP as one IP"); plan 4b's end-to-end tests send their own header.
4. **Verifying with an email no code waits for** (a typo in the address): the API answers `lapsed`, which plan 4b's page must word as "no code is waiting for that address, or it has lapsed". Pinned in Task 6.
5. **Turnstile's token used twice:** Cloudflare's siteverify refuses a replayed token; the Worker trusts its answer and adds nothing. Checked; no test here, as the behavior is Cloudflare's.

## How this plan was made

Every task was built and run in a scratch clone before this plan was written: the code blocks below are that code, and each Expected line is what its run printed. The whole flow was also run once in Cloudflare's real runtime, under `wrangler dev` with free readings on against local stand-ins for Turnstile, Resend and Claude: the status from the Durable Object's SQLite, a code held and sent, a token verified, a reading streamed with `X-Yuhd-Provider`, the slot spent, a second reading refused as `written`, and the same email told it may have another on its date. Plan 4b's end-to-end tests make that check permanent.

## Files

```
apps/web/worker/free/config.ts        the variables and secrets (Task 1)
apps/web/worker/free/schedule.ts      the UTC day's slots and providers (Task 1)
apps/web/worker/free/email.ts         cleaning emails, the blocklist (Task 2)
apps/web/worker/free/crypto.ts        HMAC, codes, tokens (Task 2)
apps/web/worker/free/disposable-domains.ts   generated by scripts/disposable-domains.ts (Task 2)
apps/web/worker/free/sql.ts           the Sql shape the ledger uses (Task 3)
apps/web/worker/free/ledger.ts        the ledger (Task 3)
apps/web/worker/free/testing.ts       tests' helpers: node:sqlite, the chart, the harness (Tasks 3, 5, 6)
apps/web/src/lib/reading/own-key/{adapter,anthropic,openai}.ts   the free path's request settings (Task 4)
apps/web/worker/free/providers.ts     the requests, spend caps, reading along (Task 4)
apps/web/worker/free/requests.ts      the request checks (Task 5)
apps/web/worker/headers.ts            the Worker's security headers, moved (Task 6)
apps/web/worker/free/routes.ts        /api/free/ (Tasks 6, 7)
apps/web/worker/cloudflare.d.ts, entry.ts, free/ledger-object.ts, index.ts, wrangler.jsonc   wiring (Task 8)
apps/web/scripts/eval/models.ts, scripts/eval-readings.ts   the harness's options (Task 9)
```

---

### Task 1: The free readings' configuration and schedule

**Files:**
- Test: `apps/web/worker/free/config.test.ts`
- Create: `apps/web/worker/free/config.ts`
- Test: `apps/web/worker/free/schedule.test.ts`
- Create: `apps/web/worker/free/schedule.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `worker/free/config.ts`: `type Effort`, `type Provider = 'anthropic' | 'openai'`, `type FreeConfig`, `type FreeVars`, `type FreeSecrets`, `freeConfig(vars: FreeVars): FreeConfig` (throws naming the variable), `freeSecrets(env): FreeSecrets` (throws naming every missing secret). `worker/free/schedule.ts`: `utcDay(nowMs): string`, `slotTimes(day, perDay): number[]`, `released(nowMs, perDay): { day; count; next }`, `preferredProvider(index, openaiReady): Provider`.

- [ ] **Step 1: Write the failing tests**

`apps/web/worker/free/config.test.ts` (new):

```ts
import { describe, expect, it } from 'vitest';
import { freeConfig, freeSecrets } from './config.ts';

describe('freeConfig', () => {
  it('reads nothing set as free readings switched off, eight a day, three follow-ups, Opus at medium effort', () => {
    // #given a Worker with no free-reading variables
    const config = freeConfig({});
    // #then free readings are off, and the rest takes the spec's values
    expect(config).toEqual({
      enabled: false,
      perDay: 8,
      followUps: 3,
      anthropic: { model: 'claude-opus-5-5', effort: 'medium', base: 'https://api.anthropic.com/v1' },
      openai: { model: null, base: 'https://api.openai.com/v1' },
      emailFrom: 'yuhd <code@yuhd.com>',
      resendBase: 'https://api.resend.com',
      turnstileBase: 'https://challenges.cloudflare.com',
    });
  });

  it('switches free readings on only for the exact word true', () => {
    expect([freeConfig({ FREE_ENABLED: 'true' }).enabled, freeConfig({ FREE_ENABLED: 'yes' }).enabled]).toEqual([
      true,
      false,
    ]);
  });

  it('takes the OpenAI model the evals chose, and the effort they chose for Claude', () => {
    const config = freeConfig({ FREE_OPENAI_MODEL: 'gpt-6.2-sol', FREE_ANTHROPIC_EFFORT: 'high' });
    expect([config.openai.model, config.anthropic.effort]).toEqual(['gpt-6.2-sol', 'high']);
  });

  it('refuses a daily count that is not a whole number from 1 to 24, naming the variable', () => {
    expect(() => freeConfig({ FREE_PER_DAY: '0' })).toThrow(
      'FREE_PER_DAY is "0": it must be a whole number from 1 to 24',
    );
  });

  it('refuses an effort Claude has no level for, naming the variable', () => {
    expect(() => freeConfig({ FREE_ANTHROPIC_EFFORT: 'huge' })).toThrow(
      'FREE_ANTHROPIC_EFFORT is "huge": it must be one of low, medium, high, xhigh, max',
    );
  });
});

describe('freeSecrets', () => {
  it('names every secret that is not set', () => {
    expect(() => freeSecrets({ ANTHROPIC_API_KEY: 'a', OPENAI_API_KEY: 'o', TURNSTILE_SECRET: 't' })).toThrow(
      'free readings need these secrets set: RESEND_API_KEY, FREE_TOKEN_SECRET, FREE_EMAIL_PEPPER',
    );
  });

  it('gives the six secrets when all are set', () => {
    const all = {
      ANTHROPIC_API_KEY: 'a',
      OPENAI_API_KEY: 'o',
      TURNSTILE_SECRET: 't',
      RESEND_API_KEY: 'r',
      FREE_TOKEN_SECRET: 's',
      FREE_EMAIL_PEPPER: 'p',
    };
    expect(freeSecrets({ ...all, OTHER: 'x' } as typeof all)).toEqual(all);
  });
});
```

`apps/web/worker/free/schedule.test.ts` (new):

```ts
import { describe, expect, it } from 'vitest';
import { preferredProvider, released, slotTimes, utcDay } from './schedule.ts';

const at = (iso: string): number => Date.parse(iso);

describe('the schedule (spec §1.1: one slot every three hours from 00:00 UTC)', () => {
  it('opens eight slots a day, one every three hours', () => {
    const times = slotTimes('2026-12-24', 8).map((t) => new Date(t).toISOString().slice(11, 16));
    expect(times).toEqual(['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00']);
  });

  it('counts the slots opened by now and gives the next opening', () => {
    // #given 10:30 UTC, after the 09:00 slot
    const now = released(at('2026-12-24T10:30:00Z'), 8);
    // #then four have opened and the next is at noon
    expect([now.day, now.count, new Date(now.next).toISOString()]).toEqual([
      '2026-12-24',
      4,
      '2026-12-24T12:00:00.000Z',
    ]);
  });

  it('opens a slot at the very moment its time comes', () => {
    expect(released(at('2026-12-24T03:00:00Z'), 8).count).toBe(2);
  });

  it('gives tomorrow’s first slot as the next once all of today’s have opened', () => {
    expect(new Date(released(at('2026-12-24T22:00:00Z'), 8).next).toISOString()).toBe('2026-12-25T00:00:00.000Z');
  });

  it('turns the day at 00:00 UTC, whatever the visitor’s own time', () => {
    expect([utcDay(at('2026-12-24T23:59:59Z')), utcDay(at('2026-12-25T00:00:00Z'))]).toEqual([
      '2026-12-24',
      '2026-12-25',
    ]);
  });

  it('gives even slots to Claude and odd slots to OpenAI once it has a model, and every slot to Claude before', () => {
    expect([0, 1, 2, 3].map((i) => preferredProvider(i, true))).toEqual(['anthropic', 'openai', 'anthropic', 'openai']);
    expect([0, 1, 2, 3].map((i) => preferredProvider(i, false))).toEqual([
      'anthropic',
      'anthropic',
      'anthropic',
      'anthropic',
    ]);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker/free`
Expected: FAIL: both files fail to import (`Cannot find module './config.ts'`, `'./schedule.ts'`).

- [ ] **Step 3: Write the code**

`apps/web/worker/free/config.ts` (new):

```ts
/** How hard Claude thinks before it writes (the free path's effort, chosen by the evals: spec §5, §9). */
export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';
export type Provider = 'anthropic' | 'openai';

/** Free readings as the operator configures them (spec §7); nothing here can be changed by a visitor. */
export type FreeConfig = {
  enabled: boolean;
  perDay: number;
  followUps: number;
  anthropic: { model: string; effort: Effort; base: string };
  /** `model` is null until the evals choose one; its slots go to Claude until then (spec §1.1). */
  openai: { model: string | null; base: string };
  emailFrom: string;
  resendBase: string;
  turnstileBase: string;
};

/** The Worker's free-reading variables, as wrangler.jsonc and the dashboard give them: every value a string. */
export type FreeVars = {
  FREE_ENABLED?: string;
  FREE_PER_DAY?: string;
  FREE_FOLLOW_UPS?: string;
  FREE_ANTHROPIC_MODEL?: string;
  FREE_ANTHROPIC_EFFORT?: string;
  FREE_OPENAI_MODEL?: string;
  FREE_EMAIL_FROM?: string;
  ANTHROPIC_BASE?: string;
  OPENAI_BASE?: string;
  RESEND_BASE?: string;
  TURNSTILE_BASE?: string;
};

/** The Worker's free-reading secrets (spec §7), set with `wrangler secret put`. */
export type FreeSecrets = {
  ANTHROPIC_API_KEY: string;
  OPENAI_API_KEY: string;
  TURNSTILE_SECRET: string;
  RESEND_API_KEY: string;
  FREE_TOKEN_SECRET: string;
  FREE_EMAIL_PEPPER: string;
};

const EFFORTS: readonly Effort[] = ['low', 'medium', 'high', 'xhigh', 'max'];
const SECRET_NAMES: readonly (keyof FreeSecrets)[] = [
  'ANTHROPIC_API_KEY',
  'OPENAI_API_KEY',
  'TURNSTILE_SECRET',
  'RESEND_API_KEY',
  'FREE_TOKEN_SECRET',
  'FREE_EMAIL_PEPPER',
];

function whole(name: string, value: string | undefined, fallback: number, least: number, most: number): number {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < least || n > most) {
    throw new Error(`${name} is "${value}": it must be a whole number from ${least} to ${most}`);
  }
  return n;
}

/** Reads the free-reading variables, failing with the variable named when one isn't a value the Worker can use. */
export function freeConfig(vars: FreeVars): FreeConfig {
  const effort = vars.FREE_ANTHROPIC_EFFORT || 'medium';
  if (!(EFFORTS as readonly string[]).includes(effort)) {
    throw new Error(`FREE_ANTHROPIC_EFFORT is "${effort}": it must be one of ${EFFORTS.join(', ')}`);
  }
  return {
    enabled: vars.FREE_ENABLED === 'true',
    perDay: whole('FREE_PER_DAY', vars.FREE_PER_DAY, 8, 1, 24),
    followUps: whole('FREE_FOLLOW_UPS', vars.FREE_FOLLOW_UPS, 3, 0, 10),
    anthropic: {
      model: vars.FREE_ANTHROPIC_MODEL || 'claude-opus-5-5',
      effort: effort as Effort,
      base: vars.ANTHROPIC_BASE || 'https://api.anthropic.com/v1',
    },
    openai: { model: vars.FREE_OPENAI_MODEL || null, base: vars.OPENAI_BASE || 'https://api.openai.com/v1' },
    emailFrom: vars.FREE_EMAIL_FROM || 'yuhd <code@yuhd.com>',
    resendBase: vars.RESEND_BASE || 'https://api.resend.com',
    turnstileBase: vars.TURNSTILE_BASE || 'https://challenges.cloudflare.com',
  };
}

/** The secrets free readings need, or an error naming every one that isn't set. */
export function freeSecrets(env: Partial<Record<keyof FreeSecrets, string>>): FreeSecrets {
  const missing = SECRET_NAMES.filter((name) => !env[name]);
  if (missing.length > 0) throw new Error(`free readings need these secrets set: ${missing.join(', ')}`);
  return Object.fromEntries(SECRET_NAMES.map((name) => [name, env[name]])) as FreeSecrets;
}
```

`apps/web/worker/free/schedule.ts` (new):

```ts
import type { Provider } from './config.ts';

const DAY_MS = 86_400_000;

/** The UTC day a moment falls in, as YYYY-MM-DD: the ledger's days turn at 00:00 UTC (spec §1.1). */
export function utcDay(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

/** When each of a day's slots opens, in ms: `perDay` of them, evenly spaced from 00:00 UTC (spec §4). */
export function slotTimes(day: string, perDay: number): number[] {
  const start = Date.parse(`${day}T00:00:00Z`);
  return Array.from({ length: perDay }, (_, i) => start + Math.round((i * DAY_MS) / perDay));
}

/** How many of today's slots have opened by now, and when the next one opens (tomorrow's first, once all have). */
export function released(nowMs: number, perDay: number): { day: string; count: number; next: number } {
  const day = utcDay(nowMs);
  const times = slotTimes(day, perDay);
  const count = times.filter((t) => t <= nowMs).length;
  const next = times[count] ?? Date.parse(`${day}T00:00:00Z`) + DAY_MS;
  return { day, count, next };
}

/** The provider a slot would go to: even slots Claude, odd slots OpenAI once it has a model (spec §4). */
export function preferredProvider(index: number, openaiReady: boolean): Provider {
  return index % 2 === 1 && openaiReady ? 'openai' : 'anthropic';
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker/free`
Expected: PASS: 13 tests (config 7, schedule 6).

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web
git commit -m "feat(web): the free readings' configuration and schedule" -m "The Worker reads the free-reading variables (switched off unless FREE_ENABLED is true; eight a day; three follow-ups; Opus at the evals' effort; no OpenAI model until the evals choose one) and its six secrets, naming any variable it can't use and every secret that's missing; the schedule opens a slot every three hours from 00:00 UTC, even slots for Claude and odd ones for OpenAI once it has a model." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Clean emails, the disposable blocklist, and signed tokens

**Files:**
- Modify: `apps/web/package.json`
- Create: `apps/web/scripts/disposable-domains.ts`
- Test: `apps/web/worker/free/crypto.test.ts`
- Create: `apps/web/worker/free/crypto.ts`
- Generate: `apps/web/worker/free/disposable-domains.ts` (by `pnpm --filter @yuhd/web update:disposable`; not written by hand)
- Test: `apps/web/worker/free/email.test.ts`
- Create: `apps/web/worker/free/email.ts`
- Modify: `biome.json`

**Interfaces:**
- Consumes: `Provider` (Task 1).
- Produces: `worker/free/email.ts`: `cleanEmail(raw): string | null`, `isDisposable(email): boolean`. `worker/free/crypto.ts`: `hmacHex(secret, data): Promise<string>`, `sameText(a, b): boolean`, `sixDigits(): string`, `type ReadingToken = { reading; provider; model; expires }`, `signToken(secret, token): Promise<string>`, `readToken(secret, value): Promise<ReadingToken | null>` (signature only; the caller checks expiry). `worker/free/disposable-domains.ts` (generated): `DISPOSABLE_DOMAINS: string`, one domain a line. `pnpm --filter @yuhd/web update:disposable`.

- [ ] **Step 1: Write the failing tests**

`apps/web/worker/free/crypto.test.ts` (new):

```ts
import { describe, expect, it } from 'vitest';
import { hmacHex, readToken, sameText, signToken, sixDigits } from './crypto.ts';

const NOW = Date.parse('2026-12-24T10:00:00Z');
const TOKEN = { reading: 'r1', provider: 'anthropic' as const, model: 'claude-opus-5-5', expires: NOW + 60_000 };

describe('hmacHex', () => {
  it('gives the same 64 hex digits for the same secret and text, and different ones under another secret', async () => {
    const [a, b, c] = await Promise.all([
      hmacHex('pepper', 'ana@x.com'),
      hmacHex('pepper', 'ana@x.com'),
      hmacHex('salt', 'ana@x.com'),
    ]);
    expect([/^[0-9a-f]{64}$/.test(a), a === b, a === c]).toEqual([true, true, false]);
  });
});

describe('sameText', () => {
  it('tells equal strings from strings that differ anywhere, or in length', () => {
    expect([sameText('abc', 'abc'), sameText('abc', 'abd'), sameText('abc', 'abcd')]).toEqual([true, false, false]);
  });
});

describe('sixDigits', () => {
  it('gives six digits each time', () => {
    expect(Array.from({ length: 50 }, sixDigits).every((code) => /^\d{6}$/.test(code))).toBe(true);
  });
});

describe('reading tokens (spec §6)', () => {
  it('reads back a token it signed', async () => {
    expect(await readToken('secret', await signToken('secret', TOKEN))).toEqual(TOKEN);
  });

  it('refuses a token signed under another secret', async () => {
    expect(await readToken('secret', await signToken('other', TOKEN))).toBeNull();
  });

  it('refuses a token whose claims were changed after signing', async () => {
    const [, signature] = (await signToken('secret', TOKEN)).split('.');
    const forged = btoa(JSON.stringify({ ...TOKEN, model: 'claude-fable-5-2' })).replace(/=+$/, '');
    expect(await readToken('secret', `${forged}.${signature}`)).toBeNull();
  });

  it('reads back a token past its expiry, for the caller to say it has expired', async () => {
    expect((await readToken('secret', await signToken('secret', { ...TOKEN, expires: NOW - 1 })))?.expires).toBe(
      NOW - 1,
    );
  });

  it('refuses text that isn’t a token at all', async () => {
    expect(await Promise.all(['', 'abc', 'a.b.c', '!!!.abc'].map((t) => readToken('secret', t)))).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});
```

`apps/web/worker/free/email.test.ts` (new):

```ts
import { describe, expect, it } from 'vitest';
import { cleanEmail, isDisposable } from './email.ts';

describe('cleanEmail (spec §3)', () => {
  it('lowercases an address and trims the spaces around it', () => {
    expect(cleanEmail('  Ana@Example.COM ')).toBe('ana@example.com');
  });

  it('drops a +tag, so one inbox can’t pass as many', () => {
    expect(cleanEmail('ana+yuhd2@example.com')).toBe('ana@example.com');
  });

  it('drops the dots in a Gmail address, and reads googlemail.com as gmail.com', () => {
    expect([cleanEmail('a.n.a@gmail.com'), cleanEmail('A.na+x@googlemail.com')]).toEqual([
      'ana@gmail.com',
      'ana@gmail.com',
    ]);
  });

  it('keeps the dots everywhere else, where they make a different inbox', () => {
    expect(cleanEmail('a.n.a@example.com')).toBe('a.n.a@example.com');
  });

  it('gives nothing for text that isn’t an address', () => {
    expect(
      ['', 'ana', 'ana@', '@example.com', 'ana@example', 'a na@example.com', '+x@example.com'].map(cleanEmail),
    ).toEqual([null, null, null, null, null, null, null]);
  });
});

describe('isDisposable (spec §6)', () => {
  it('refuses a domain on the blocklist, and any domain under one', () => {
    expect([isDisposable('ana@mailinator.com'), isDisposable('ana@eu.mailinator.com')]).toEqual([true, true]);
  });

  it('lets an ordinary mail domain through', () => {
    expect([isDisposable('ana@gmail.com'), isDisposable('ana@yuhd.com')]).toEqual([false, false]);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker/free`
Expected: FAIL: `email.test.ts` and `crypto.test.ts` fail to import; Task 1's 13 still pass.

- [ ] **Step 3: Write the code**

`apps/web/package.json` (change):

```diff
diff --git a/apps/web/package.json b/apps/web/package.json
--- a/apps/web/package.json
+++ b/apps/web/package.json
@@ -14,6 +14,7 @@
     "eval:readings": "node --env-file-if-exists=../../.env scripts/eval-readings.ts",
     "checklist:own-key": "node --env-file-if-exists=../../.env scripts/own-key-check.ts",
     "write:masters": "node --env-file-if-exists=../../.env scripts/write-masters.ts",
+    "update:disposable": "node scripts/disposable-domains.ts",
     "deploy": "wrangler deploy"
   },
   "dependencies": {
```

`apps/web/scripts/disposable-domains.ts` (new):

```ts
import { writeFileSync } from 'node:fs';

/**
 * Writes the disposable-email blocklist free readings refuse (spec §6) into worker/free/disposable-domains.ts, from
 * the CC0 disposable-email-domains list. Run by hand when the list should be refreshed:
 *
 *   pnpm --filter @yuhd/web update:disposable
 */
const SOURCE =
  'https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/main/disposable_email_blocklist.conf';
const OUT = new URL('../worker/free/disposable-domains.ts', import.meta.url);

const response = await fetch(SOURCE);
if (!response.ok) throw new Error(`${SOURCE} answered ${response.status}`);
const domains = (await response.text())
  .split('\n')
  .map((line) => line.trim().toLowerCase())
  .filter((line) => /^[a-z0-9.-]+\.[a-z0-9-]+$/.test(line));
const day = new Date().toISOString().slice(0, 10);
writeFileSync(
  OUT,
  [
    `// Generated by scripts/disposable-domains.ts on ${day} from disposable-email-domains (CC0 1.0):`,
    `// ${SOURCE}`,
    '// Do not edit by hand; run pnpm --filter @yuhd/web update:disposable to refresh it.',
    `export const DISPOSABLE_DOMAINS = \`${domains.join('\n')}\`;`,
    '',
  ].join('\n'),
);
console.log(`wrote ${domains.length} domains to ${OUT.pathname}`);
```

`apps/web/worker/free/crypto.ts` (new):

```ts
import type { Provider } from './config.ts';

const text = new TextEncoder();

/** HMAC-SHA256 of `data` under `secret`, as hex: the ledger's keys for emails and IPs, and the codes' hashes (spec §4). */
export async function hmacHex(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', text.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, text.encode(data)));
  return [...signature].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Whether two strings are the same, taking the same time however early they differ. */
export function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let differs = 0;
  for (let i = 0; i < a.length; i++) differs |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return differs === 0;
}

/** The largest multiple of a million a 32-bit number reaches: draws at or above it are drawn again, so no code is likelier. */
const FAIR_BELOW = 4_294_000_000;

/** A sign-in code: six digits, from the platform's secure random source. */
export function sixDigits(): string {
  for (;;) {
    const [n = FAIR_BELOW] = crypto.getRandomValues(new Uint32Array(1));
    if (n < FAIR_BELOW) return String(n % 1_000_000).padStart(6, '0');
  }
}

/** What a free reading's token carries (spec §6): its id, provider, model and expiry, nothing personal. */
export type ReadingToken = { reading: string; provider: Provider; model: string; expires: number };

const base64url = (s: string): string => btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const unbase64url = (s: string): string => atob(s.replaceAll('-', '+').replaceAll('_', '/'));

/** The token as the browser keeps it: the claims, then their HMAC under the token secret. */
export async function signToken(secret: string, token: ReadingToken): Promise<string> {
  const claims = base64url(JSON.stringify(token));
  return `${claims}.${await hmacHex(secret, claims)}`;
}

/** The token's claims if its signature holds; null otherwise. Whether it has expired is the caller's to say. */
export async function readToken(secret: string, value: string): Promise<ReadingToken | null> {
  const [claims, signature, extra] = value.split('.');
  if (!claims || !signature || extra !== undefined) return null;
  if (!sameText(signature, await hmacHex(secret, claims))) return null;
  let token: unknown;
  try {
    token = JSON.parse(unbase64url(claims));
  } catch {
    return null;
  }
  if (typeof token !== 'object' || token === null) return null;
  const { reading, provider, model, expires } = token as Record<string, unknown>;
  const ok =
    typeof reading === 'string' &&
    (provider === 'anthropic' || provider === 'openai') &&
    typeof model === 'string' &&
    typeof expires === 'number';
  return ok ? { reading, provider, model, expires } : null;
}
```

`apps/web/worker/free/email.ts` (new):

```ts
import { DISPOSABLE_DOMAINS } from './disposable-domains.ts';

const GMAIL = new Set(['gmail.com', 'googlemail.com']);
let disposable: Set<string> | null = null;

/**
 * An email as the ledger knows it (spec §3): lowercased, any `+tag` dropped, and in Gmail the dots dropped too, so one
 * inbox can't pass as many. Null for anything that isn't an address.
 */
export function cleanEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  const at = email.lastIndexOf('@');
  let local = email.slice(0, at).split('+')[0] ?? '';
  let domain = email.slice(at + 1);
  if (GMAIL.has(domain)) {
    local = local.replaceAll('.', '');
    domain = 'gmail.com';
  }
  return local ? `${local}@${domain}` : null;
}

/** Whether an email's domain, or a domain it sits under, is on the disposable blocklist (spec §6). */
export function isDisposable(email: string): boolean {
  disposable ??= new Set(DISPOSABLE_DOMAINS.split('\n'));
  const parts = email.slice(email.lastIndexOf('@') + 1).split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    if (disposable.has(parts.slice(i).join('.'))) return true;
  }
  return false;
}
```

`biome.json` (change):

```diff
diff --git a/biome.json b/biome.json
--- a/biome.json
+++ b/biome.json
@@ -19,6 +19,7 @@
       "!**/src/lib/chart/fixtures",
       "!**/src/data/places.json",
       "!**/src/data/saints-and-sages/*.chart.json",
+      "!**/worker/free/disposable-domains.ts",
       "!**/wasm/swisseph.mjs",
       "!**/*.md"
     ]
```

Then generate the blocklist:

Run: `pnpm --filter @yuhd/web update:disposable`
Expected: wrote 12717 domains to …/worker/free/disposable-domains.ts (the count grows as the list does; it is fetched from the CC0 disposable-email-domains list)

- [ ] **Step 4: Run them to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker/free`
Expected: PASS: 28 tests (Task 1's 13, email 7, crypto 8).

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web biome.json
git commit -m "feat(web): clean emails, the disposable blocklist and signed tokens for free readings" -m "An email is lowercased, its +tag and Gmail's dots dropped, so one inbox can't pass as many; the CC0 disposable-email-domains list is generated into the Worker by pnpm update:disposable; HMAC keys, six-digit codes drawn so none is likelier, and reading tokens signed and checked in constant time." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: The ledger

**Files:**
- Test: `apps/web/worker/free/ledger.test.ts`
- Create: `apps/web/worker/free/ledger.ts`
- Create: `apps/web/worker/free/sql.ts`
- Create: `apps/web/worker/free/testing.ts`

**Interfaces:**
- Consumes: `Provider` (Task 1), `released`, `utcDay`, `preferredProvider` (Task 1), `sameText` (Task 2).
- Produces: `worker/free/sql.ts`: `type SqlValue`, `type SqlRow`, `type Sql` (the shape of a Durable Object's `ctx.storage.sql`). `worker/free/ledger.ts`: `type LedgerRules = { perDay; followUps; anthropicModel; openaiModel: string | null }`, `type LedgerStatus = { open; next; paused }`, `type HoldResult`, `type VerifyResult`, `type BeginResult`, `class Ledger(sql, rules)` with `status(nowMs)`, `hold({ email, ip, codeHash, nowMs })`, `releaseHold({ email, ip, nowMs })`, `verify({ email, codeHash, readingId, nowMs })`, `beginReading(id, nowMs)`, `readingStarted(id)`, `readingFailed(id, nowMs)`, `handBack(id)`, `beginFollowUp(id, nowMs)`, `followUpFailed(id)`, `pause(provider, nowMs)`. `worker/free/testing.ts`: `memorySql(): Sql` (node:sqlite, tests only).

- [ ] **Step 1: Write the failing tests**

`apps/web/worker/free/ledger.test.ts` (new):

```ts
import { describe, expect, it } from 'vitest';
import { Ledger, type LedgerRules } from './ledger.ts';
import { memorySql } from './testing.ts';

const at = (iso: string): number => Date.parse(iso);
const MIN = 60_000;
const RULES: LedgerRules = { perDay: 8, followUps: 3, anthropicModel: 'claude-opus-5-5', openaiModel: null };
const ledger = (rules: Partial<LedgerRules> = {}): Ledger => new Ledger(memorySql(), { ...RULES, ...rules });
const hold = (l: Ledger, email: string, nowMs: number, ip = `ip-${email}`, codeHash = `hash-${email}`) =>
  l.hold({ email, ip, codeHash, nowMs });
const verify = (l: Ledger, email: string, nowMs: number, codeHash = `hash-${email}`, readingId = `r-${email}`) =>
  l.verify({ email, codeHash, readingId, nowMs });
/** A reading of `email`'s, verified at `nowMs`. */
function verified(l: Ledger, email: string, nowMs: number): string {
  hold(l, email, nowMs);
  const v = verify(l, email, nowMs);
  if (!v.ok) throw new Error(`expected ${email} verified, got ${v.kind}`);
  return v.reading;
}

/** A reading of `email`'s, verified, begun and its words come, at `nowMs`: its slot spent, its 30 days begun. */
function written(l: Ledger, email: string, nowMs: number): string {
  const id = verified(l, email, nowMs);
  l.beginReading(id, nowMs);
  l.readingStarted(id);
  return id;
}

const T = at('2026-12-24T10:30:00Z');

describe('status', () => {
  it('counts the slots opened today and not taken, and gives the next opening', () => {
    expect(ledger().status(T)).toEqual({ open: 4, next: at('2026-12-24T12:00:00Z'), paused: false });
  });
});

describe('holding a slot for a code (spec §2, §4)', () => {
  it('holds the earliest open slot for 10 minutes', () => {
    const l = ledger();
    expect([hold(l, 'a', T), l.status(T).open]).toEqual([{ ok: true, heldUntil: T + 10 * MIN }, 3]);
  });

  it('gives an email asking again while its hold lives a new code for the same slot and time, not another hold', () => {
    const l = ledger();
    hold(l, 'a', T, 'ip', 'first');
    expect([hold(l, 'a', T + MIN, 'ip', 'second'), l.status(T + MIN).open]).toEqual([
      { ok: true, heldUntil: T + 10 * MIN },
      3,
    ]);
    expect(verify(l, 'a', T + MIN, 'second').ok).toBe(true);
  });

  it('lets a hold lapse after 10 minutes, its slot open again', () => {
    const l = ledger();
    hold(l, 'a', T);
    expect([l.status(T + 10 * MIN).open, verify(l, 'a', T + 10 * MIN)]).toEqual([4, { ok: false, kind: 'lapsed' }]);
  });

  it('gives each email one hold a UTC day, even after its hold lapsed', () => {
    const l = ledger();
    hold(l, 'a', T);
    expect(hold(l, 'a', T + 11 * MIN)).toEqual({ ok: false, kind: 'too-many' });
  });

  it('gives each IP two holds a UTC day', () => {
    const l = ledger();
    hold(l, 'a', T, 'same');
    hold(l, 'b', T, 'same');
    expect(hold(l, 'c', T, 'same')).toEqual({ ok: false, kind: 'too-many' });
  });

  it('says when the next slot opens once today’s opened slots are all held', () => {
    // #given half past midnight, when only the first slot has opened, held by one visitor
    const l = ledger();
    const early = at('2026-12-24T00:30:00Z');
    hold(l, 'a', early);
    // #then another is told when the next opens
    expect(hold(l, 'b', early)).toEqual({ ok: false, kind: 'none-open', next: at('2026-12-24T03:00:00Z') });
  });

  it('lets a hold go when its code couldn’t be sent, its slot open and the hold uncounted', () => {
    const l = ledger();
    hold(l, 'a', T);
    l.releaseHold({ email: 'a', ip: 'ip-a', nowMs: T });
    expect([l.status(T).open, hold(l, 'a', T).ok]).toEqual([4, true]);
  });
});

describe('verifying a code (spec §2, §4)', () => {
  it('gives the held slot to a reading by Claude, open for 7 days, and takes it from the pool', () => {
    const l = ledger();
    hold(l, 'a', T);
    expect([verify(l, 'a', T + MIN), l.status(T + 5 * MIN).open]).toEqual([
      { ok: true, reading: 'r-a', provider: 'anthropic', model: 'claude-opus-5-5', expires: T + MIN + 7 * 86_400_000 },
      3,
    ]);
  });

  it('starts the email’s 30 days: asking again before then is refused, with the date it may', () => {
    const l = ledger();
    written(l, 'a', T);
    expect(hold(l, 'a', at('2027-01-10T10:00:00Z'))).toEqual({ ok: false, kind: 'recent', again: '2027-01-23' });
  });

  it('gives the email another free reading 30 days on', () => {
    const l = ledger();
    written(l, 'a', T);
    expect(hold(l, 'a', at('2027-01-23T10:00:00Z')).ok).toBe(true);
  });

  it('counts down a wrong code’s tries, and after the fifth reopens the slot and drops the code', () => {
    const l = ledger();
    hold(l, 'a', T);
    const tries = [1, 2, 3, 4, 5].map(() => verify(l, 'a', T, 'wrong'));
    expect(tries.map((t) => (t.ok ? 'ok' : t.kind === 'wrong-code' ? t.triesLeft : t.kind))).toEqual([4, 3, 2, 1, 0]);
    expect([l.status(T).open, verify(l, 'a', T)]).toEqual([4, { ok: false, kind: 'lapsed' }]);
  });
});

describe('the two providers (spec §4)', () => {
  const OPENAI = { openaiModel: 'gpt-6.2-sol' };
  const noon = at('2026-12-24T03:30:00Z');

  it('gives odd slots to OpenAI once it has a model', () => {
    const l = ledger(OPENAI);
    verified(l, 'a', noon);
    hold(l, 'b', noon);
    expect(verify(l, 'b', noon)).toMatchObject({ ok: true, provider: 'openai', model: 'gpt-6.2-sol' });
  });

  it('gives OpenAI’s slot to Claude while OpenAI rests after its spend cap', () => {
    const l = ledger(OPENAI);
    verified(l, 'a', noon);
    l.pause('openai', noon);
    hold(l, 'b', noon);
    expect(verify(l, 'b', noon)).toMatchObject({ ok: true, provider: 'anthropic' });
  });

  it('pauses free readings while both rest, and serves again an hour on', () => {
    const l = ledger(OPENAI);
    l.pause('anthropic', noon);
    l.pause('openai', noon);
    expect([hold(l, 'a', noon), l.status(noon), l.status(noon + 60 * MIN).paused]).toEqual([
      { ok: false, kind: 'paused' },
      { open: 0, next: at('2026-12-24T06:00:00Z'), paused: true },
      false,
    ]);
  });
});

describe('writing the reading (spec §2)', () => {
  it('lets a verified reading begin once', () => {
    const l = ledger();
    const id = verified(l, 'a', T);
    expect([l.beginReading(id, T), l.beginReading(id, T), l.beginReading('nobody', T)]).toEqual([
      { ok: true },
      { ok: false, kind: 'written' },
      { ok: false, kind: 'token' },
    ]);
  });

  it('lets a reading that failed before any text begin again once; a second failure hands its slot back', () => {
    const l = ledger();
    const id = verified(l, 'a', T);
    l.beginReading(id, T);
    l.readingFailed(id, T);
    expect(l.beginReading(id, T + MIN)).toEqual({ ok: true });
    l.readingFailed(id, T + MIN);
    expect([l.beginReading(id, T + MIN), l.status(T + MIN).open, hold(l, 'a', T + 2 * MIN).ok]).toEqual([
      { ok: false, kind: 'token' },
      4,
      true,
    ]);
  });

  it('hands back the slot of a reading not begun within 10 minutes of its code', () => {
    const l = ledger();
    verified(l, 'a', T);
    expect([l.status(T + 10 * MIN).open, hold(l, 'a', T + 10 * MIN).ok]).toEqual([4, true]);
  });

  it('hands back the slot of a reading begun but silent for 10 minutes, as a hung stream leaves one', () => {
    const l = ledger();
    const id = verified(l, 'a', T);
    l.beginReading(id, T + MIN);
    expect([l.status(T + 11 * MIN).open, hold(l, 'a', T + 11 * MIN).ok]).toEqual([4, true]);
  });

  it('spends the slot once the reading’s words have come, whatever happens after', () => {
    const l = ledger();
    const id = verified(l, 'a', T);
    l.beginReading(id, T);
    l.readingStarted(id);
    l.readingFailed(id, T);
    l.handBack(id);
    expect(l.status(T + 30 * MIN).open).toBe(3);
  });
});

describe('follow-ups (spec §2)', () => {
  it('allows none before the reading has started', () => {
    const l = ledger();
    const id = verified(l, 'a', T);
    expect(l.beginFollowUp(id, T)).toEqual({ ok: false, kind: 'token' });
  });

  it('allows three, and gives one back when its answer failed before it began', () => {
    const l = ledger();
    const id = verified(l, 'a', T);
    l.beginReading(id, T);
    l.readingStarted(id);
    const three = [1, 2, 3].map(() => l.beginFollowUp(id, T).ok);
    const fourth = l.beginFollowUp(id, T);
    l.followUpFailed(id);
    expect([three, fourth, l.beginFollowUp(id, T)]).toEqual([
      [true, true, true],
      { ok: false, kind: 'no-more' },
      { ok: true },
    ]);
  });

  it('closes them 7 days after the code was verified', () => {
    const l = ledger();
    const id = verified(l, 'a', T);
    l.beginReading(id, T);
    l.readingStarted(id);
    expect(l.beginFollowUp(id, T + 7 * 86_400_000)).toEqual({ ok: false, kind: 'token' });
  });
});

describe('a new day (spec §1.1)', () => {
  it('starts with all of its slots, none carried over', () => {
    const l = ledger();
    verified(l, 'a', T);
    expect(l.status(at('2026-12-25T21:30:00Z')).open).toBe(8);
  });
});
```

`apps/web/worker/free/testing.ts` (new):

```ts
import { DatabaseSync } from 'node:sqlite';
import type { Sql, SqlRow } from './sql.ts';

/** An in-memory SQLite database shaped like a Durable Object's `ctx.storage.sql`, for the ledger's tests. */
export function memorySql(): Sql {
  const db = new DatabaseSync(':memory:');
  return {
    exec: <T extends SqlRow>(query: string, ...bindings: (string | number | null)[]) => {
      const rows = db.prepare(query).all(...bindings) as T[];
      return { toArray: () => rows };
    },
  };
}
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker/free`
Expected: FAIL: `ledger.test.ts` fails to import (`Cannot find module './ledger.ts'`).

- [ ] **Step 3: Write the code**

`apps/web/worker/free/ledger.ts` (new):

```ts
import type { Provider } from './config.ts';
import { sameText } from './crypto.ts';
import { preferredProvider, released, utcDay } from './schedule.ts';
import type { Sql } from './sql.ts';

const MINUTE = 60_000;
const DAY = 86_400_000;
/**
 * How long a code holds its slot, and how long a reading not yet begun, failed, or begun but silent (a hung stream, or
 * the Worker cut off before any words) keeps it (spec §2).
 */
const HOLD_MS = 10 * MINUTE;
const RETRY_MS = 10 * MINUTE;
/** How long a provider rests after answering that its spend cap is reached (spec §5). */
const PAUSE_MS = 60 * MINUTE;
/** How long a reading's follow-ups stay open (spec §2). */
const READING_MS = 7 * DAY;
const CODE_TRIES = 5;
/** A reading that fails before any text may be begun again once; a second failure hands its slot back. */
const FAILURES = 2;
const EMAIL_DAYS = 30;
const HOLDS_PER_EMAIL = 1;
const HOLDS_PER_IP = 2;

/** What the ledger is told by configuration (spec §7). */
export type LedgerRules = { perDay: number; followUps: number; anthropicModel: string; openaiModel: string | null };

export type LedgerStatus = { open: number; next: number; paused: boolean };
export type HoldResult =
  | { ok: true; heldUntil: number }
  | { ok: false; kind: 'none-open'; next: number }
  | { ok: false; kind: 'recent'; again: string }
  | { ok: false; kind: 'too-many' }
  | { ok: false; kind: 'paused' };
export type VerifyResult =
  | { ok: true; reading: string; provider: Provider; model: string; expires: number }
  | { ok: false; kind: 'wrong-code'; triesLeft: number }
  | { ok: false; kind: 'lapsed' };
export type BeginResult = { ok: true } | { ok: false; kind: 'token' | 'written' | 'no-more' };

type ReadingRow = {
  id: string;
  day: string;
  idx: number;
  email: string;
  provider: string;
  model: string;
  state: string;
  failures: number;
  follow_ups: number;
};

/**
 * The free readings' ledger (spec §4): today's slots, the codes holding them, each email's last free reading, the
 * holds each email and IP has made today, the readings and their follow-ups, and a provider paused by its spend cap.
 * Every method runs to its end before the next begins (inside the Durable Object), so no slot is given twice.
 */
export class Ledger {
  readonly #sql: Sql;
  readonly #rules: LedgerRules;

  constructor(sql: Sql, rules: LedgerRules) {
    this.#sql = sql;
    this.#rules = rules;
    for (const table of [
      'CREATE TABLE IF NOT EXISTS slots (day TEXT, idx INTEGER, state TEXT, provider TEXT, held_until INTEGER, PRIMARY KEY (day, idx))',
      'CREATE TABLE IF NOT EXISTS codes (email TEXT PRIMARY KEY, day TEXT, idx INTEGER, hash TEXT, tries INTEGER, expires INTEGER)',
      'CREATE TABLE IF NOT EXISTS emails (email TEXT PRIMARY KEY, day TEXT)',
      'CREATE TABLE IF NOT EXISTS holds (day TEXT, who TEXT, count INTEGER, PRIMARY KEY (day, who))',
      'CREATE TABLE IF NOT EXISTS readings (id TEXT PRIMARY KEY, day TEXT, idx INTEGER, email TEXT, provider TEXT, model TEXT, state TEXT, failures INTEGER, retry_until INTEGER, follow_ups INTEGER, expires INTEGER)',
      'CREATE TABLE IF NOT EXISTS paused (provider TEXT PRIMARY KEY, until INTEGER)',
    ]) {
      sql.exec(table);
    }
  }

  /** How many slots are open now, when the next opens, and whether neither provider can serve. */
  status(nowMs: number): LedgerStatus {
    const r = this.#tidy(nowMs);
    const paused = !this.#serves('anthropic') && !this.#serves('openai');
    const open = paused ? 0 : this.#openSlots(r.day, r.count).length;
    return { open, next: r.next, paused };
  }

  /**
   * Holds the earliest open slot for a code, for 10 minutes. An email asking again while its hold lives gets a new
   * code for the same slot and time, which isn't another hold.
   */
  hold(input: { email: string; ip: string; codeHash: string; nowMs: number }): HoldResult {
    const { email, ip, codeHash, nowMs } = input;
    const r = this.#tidy(nowMs);
    if (!this.#serves('anthropic') && !this.#serves('openai')) return { ok: false, kind: 'paused' };
    const last = this.#sql.exec<{ day: string }>('SELECT day FROM emails WHERE email = ?', email).toArray()[0];
    if (last)
      return { ok: false, kind: 'recent', again: utcDay(Date.parse(`${last.day}T00:00:00Z`) + EMAIL_DAYS * DAY) };
    const live = this.#sql.exec<{ expires: number }>('SELECT expires FROM codes WHERE email = ?', email).toArray()[0];
    if (live) {
      this.#sql.exec('UPDATE codes SET hash = ?, tries = 0 WHERE email = ?', codeHash, email);
      return { ok: true, heldUntil: live.expires };
    }
    if (this.#holds(r.day, `e:${email}`) >= HOLDS_PER_EMAIL || this.#holds(r.day, `i:${ip}`) >= HOLDS_PER_IP) {
      return { ok: false, kind: 'too-many' };
    }
    const slot = this.#openSlots(r.day, r.count)[0];
    if (!slot) return { ok: false, kind: 'none-open', next: r.next };
    const heldUntil = nowMs + HOLD_MS;
    this.#sql.exec(
      "UPDATE slots SET state = 'held', provider = ?, held_until = ? WHERE day = ? AND idx = ?",
      slot.provider,
      heldUntil,
      r.day,
      slot.idx,
    );
    this.#sql.exec('INSERT INTO codes VALUES (?, ?, ?, ?, 0, ?)', email, r.day, slot.idx, codeHash, heldUntil);
    for (const who of [`e:${email}`, `i:${ip}`]) {
      this.#sql.exec(
        'INSERT INTO holds VALUES (?, ?, 1) ON CONFLICT (day, who) DO UPDATE SET count = count + 1',
        r.day,
        who,
      );
    }
    return { ok: true, heldUntil };
  }

  /** Lets a hold go when its code couldn't be sent: the slot reopens and the hold isn't counted. */
  releaseHold(input: { email: string; ip: string; nowMs: number }): void {
    const r = this.#tidy(input.nowMs);
    const code = this.#sql
      .exec<{ day: string; idx: number }>('SELECT day, idx FROM codes WHERE email = ?', input.email)
      .toArray()[0];
    if (!code) return;
    this.#sql.exec('DELETE FROM codes WHERE email = ?', input.email);
    this.#reopen(code.day, code.idx, 'held');
    for (const who of [`e:${input.email}`, `i:${input.ip}`]) {
      this.#sql.exec('UPDATE holds SET count = count - 1 WHERE day = ? AND who = ? AND count > 0', r.day, who);
    }
  }

  /** Checks a code against its hold: the slot becomes the reading's, and the email's 30 days begin (spec §4). */
  verify(input: { email: string; codeHash: string; readingId: string; nowMs: number }): VerifyResult {
    const { email, codeHash, readingId, nowMs } = input;
    this.#tidy(nowMs);
    const code = this.#sql
      .exec<{ day: string; idx: number; hash: string; tries: number }>(
        'SELECT day, idx, hash, tries FROM codes WHERE email = ?',
        email,
      )
      .toArray()[0];
    if (!code) return { ok: false, kind: 'lapsed' };
    if (!sameText(code.hash, codeHash)) {
      const tries = code.tries + 1;
      if (tries >= CODE_TRIES) {
        this.#sql.exec('DELETE FROM codes WHERE email = ?', email);
        this.#reopen(code.day, code.idx, 'held');
        return { ok: false, kind: 'wrong-code', triesLeft: 0 };
      }
      this.#sql.exec('UPDATE codes SET tries = ? WHERE email = ?', tries, email);
      return { ok: false, kind: 'wrong-code', triesLeft: CODE_TRIES - tries };
    }
    const slot = this.#sql
      .exec<{ provider: string }>('SELECT provider FROM slots WHERE day = ? AND idx = ?', code.day, code.idx)
      .toArray()[0];
    const provider: Provider = slot?.provider === 'openai' && this.#rules.openaiModel !== null ? 'openai' : 'anthropic';
    const model = provider === 'openai' ? (this.#rules.openaiModel as string) : this.#rules.anthropicModel;
    const expires = nowMs + READING_MS;
    this.#sql.exec('DELETE FROM codes WHERE email = ?', email);
    this.#sql.exec(
      "UPDATE slots SET state = 'taken', provider = ?, held_until = NULL WHERE day = ? AND idx = ?",
      provider,
      code.day,
      code.idx,
    );
    this.#sql.exec('INSERT OR REPLACE INTO emails VALUES (?, ?)', email, code.day);
    this.#sql.exec(
      "INSERT INTO readings VALUES (?, ?, ?, ?, ?, ?, 'pending', 0, ?, 0, ?)",
      readingId,
      code.day,
      code.idx,
      email,
      provider,
      model,
      nowMs + RETRY_MS,
      expires,
    );
    return { ok: true, reading: readingId, provider, model, expires };
  }

  /** Lets a verified reading be written, once; again after a failure before any text (spec §2). */
  beginReading(readingId: string, nowMs: number): BeginResult {
    this.#tidy(nowMs);
    const row = this.#reading(readingId);
    if (!row) return { ok: false, kind: 'token' };
    if (row.state !== 'pending' && row.state !== 'failed') return { ok: false, kind: 'written' };
    this.#sql.exec("UPDATE readings SET state = 'begun', retry_until = ? WHERE id = ?", nowMs + RETRY_MS, readingId);
    return { ok: true };
  }

  /** The reading's first words have come: its slot is spent. */
  readingStarted(readingId: string): void {
    this.#sql.exec("UPDATE readings SET state = 'started' WHERE id = ? AND state = 'begun'", readingId);
  }

  /** The reading failed before any text: it may be begun again for 10 minutes, once; then its slot goes back. */
  readingFailed(readingId: string, nowMs: number): void {
    const row = this.#reading(readingId);
    if (row?.state !== 'begun') return;
    if (row.failures + 1 >= FAILURES) {
      this.handBack(readingId);
      return;
    }
    this.#sql.exec(
      "UPDATE readings SET state = 'failed', failures = failures + 1, retry_until = ? WHERE id = ?",
      nowMs + RETRY_MS,
      readingId,
    );
  }

  /**
   * Hands a reading's slot back to the pool when no reading was written, with its email's 30-day mark and its hold,
   * so the visitor may ask for a new code (spec §2).
   */
  handBack(readingId: string): void {
    const row = this.#reading(readingId);
    if (!row || row.state === 'started') return;
    this.#reopen(row.day, row.idx, 'taken');
    this.#sql.exec('DELETE FROM emails WHERE email = ? AND day = ?', row.email, row.day);
    this.#sql.exec(
      'UPDATE holds SET count = count - 1 WHERE day = ? AND who = ? AND count > 0',
      row.day,
      `e:${row.email}`,
    );
    this.#sql.exec('DELETE FROM readings WHERE id = ?', readingId);
  }

  /** Counts a follow-up against the reading's allowance, before it is asked; `followUpFailed` takes it back. */
  beginFollowUp(readingId: string, nowMs: number): BeginResult {
    this.#tidy(nowMs);
    const row = this.#reading(readingId);
    if (row?.state !== 'started') return { ok: false, kind: 'token' };
    if (row.follow_ups >= this.#rules.followUps) return { ok: false, kind: 'no-more' };
    this.#sql.exec('UPDATE readings SET follow_ups = follow_ups + 1 WHERE id = ?', readingId);
    return { ok: true };
  }

  /** A follow-up failed before its answer began: it doesn't count. */
  followUpFailed(readingId: string): void {
    this.#sql.exec('UPDATE readings SET follow_ups = follow_ups - 1 WHERE id = ? AND follow_ups > 0', readingId);
  }

  /** A provider answered that its spend cap is reached: it serves no slot for an hour. */
  pause(provider: Provider, nowMs: number): void {
    this.#sql.exec('INSERT OR REPLACE INTO paused VALUES (?, ?)', provider, nowMs + PAUSE_MS);
  }

  /** Clears what has run out, and makes sure today's slots exist; gives today's release. */
  #tidy(nowMs: number): ReturnType<typeof released> {
    const r = released(nowMs, this.#rules.perDay);
    this.#sql.exec('DELETE FROM slots WHERE day != ?', r.day);
    for (let idx = 0; idx < this.#rules.perDay; idx++) {
      this.#sql.exec("INSERT OR IGNORE INTO slots VALUES (?, ?, 'open', NULL, NULL)", r.day, idx);
    }
    this.#sql.exec(
      "UPDATE slots SET state = 'open', provider = NULL, held_until = NULL WHERE state = 'held' AND held_until <= ?",
      nowMs,
    );
    this.#sql.exec('DELETE FROM codes WHERE expires <= ?', nowMs);
    const unwritten = this.#sql
      .exec<{ id: string }>(
        "SELECT id FROM readings WHERE state IN ('pending', 'failed', 'begun') AND retry_until <= ?",
        nowMs,
      )
      .toArray();
    for (const { id } of unwritten) this.handBack(id);
    this.#sql.exec('DELETE FROM emails WHERE day <= ?', utcDay(nowMs - EMAIL_DAYS * DAY));
    this.#sql.exec('DELETE FROM holds WHERE day != ?', r.day);
    this.#sql.exec('DELETE FROM readings WHERE expires <= ?', nowMs);
    this.#sql.exec('DELETE FROM paused WHERE until <= ?', nowMs);
    return r;
  }

  #serves(provider: Provider): boolean {
    if (provider === 'openai' && this.#rules.openaiModel === null) return false;
    return this.#sql.exec('SELECT 1 FROM paused WHERE provider = ?', provider).toArray().length === 0;
  }

  /** The provider a slot goes to: its preferred one, or the other while that one rests; none if both do. */
  #providerFor(idx: number): Provider | null {
    const preferred = preferredProvider(idx, this.#rules.openaiModel !== null);
    if (this.#serves(preferred)) return preferred;
    const other: Provider = preferred === 'anthropic' ? 'openai' : 'anthropic';
    return this.#serves(other) ? other : null;
  }

  #openSlots(day: string, count: number): { idx: number; provider: Provider }[] {
    return this.#sql
      .exec<{ idx: number }>(
        "SELECT idx FROM slots WHERE day = ? AND idx < ? AND state = 'open' ORDER BY idx",
        day,
        count,
      )
      .toArray()
      .flatMap(({ idx }) => {
        const provider = this.#providerFor(idx);
        return provider ? [{ idx, provider }] : [];
      });
  }

  #holds(day: string, who: string): number {
    return (
      this.#sql.exec<{ count: number }>('SELECT count FROM holds WHERE day = ? AND who = ?', day, who).toArray()[0]
        ?.count ?? 0
    );
  }

  #reopen(day: string, idx: number, from: 'held' | 'taken'): void {
    this.#sql.exec(
      "UPDATE slots SET state = 'open', provider = NULL, held_until = NULL WHERE day = ? AND idx = ? AND state = ?",
      day,
      idx,
      from,
    );
  }

  #reading(readingId: string): ReadingRow | undefined {
    return this.#sql.exec<ReadingRow>('SELECT * FROM readings WHERE id = ?', readingId).toArray()[0];
  }
}
```

`apps/web/worker/free/sql.ts` (new):

```ts
export type SqlValue = string | number | null;
export type SqlRow = Record<string, SqlValue>;

/**
 * The part of a Durable Object's SQLite storage (`ctx.storage.sql`) the ledger uses; tests give it an in-memory
 * database instead (testing.ts).
 */
export type Sql = { exec<T extends SqlRow = SqlRow>(query: string, ...bindings: SqlValue[]): { toArray(): T[] } };
```

- [ ] **Step 4: Run them to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker/free`
Expected: PASS: 52 tests (ledger 24).

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web
git commit -m "feat(web): the free readings' ledger" -m "Today's slots, the codes holding them for 10 minutes, each email's 30 days, the holds each email and IP made today, readings and their follow-ups, and a provider resting after its spend cap, in SQLite tables a Durable Object will hold; a reading not begun, failed twice, or begun but silent for 10 minutes hands its slot back. Tested against an in-memory SQLite." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Asking the providers with the server's key

**Files:**
- Modify: `apps/web/src/lib/reading/own-key/adapter.ts`
- Test: `apps/web/src/lib/reading/own-key/anthropic.test.ts`
- Modify: `apps/web/src/lib/reading/own-key/anthropic.ts`
- Test: `apps/web/src/lib/reading/own-key/openai.test.ts`
- Modify: `apps/web/src/lib/reading/own-key/openai.ts`
- Test: `apps/web/worker/free/providers.test.ts`
- Create: `apps/web/worker/free/providers.ts`

**Interfaces:**
- Consumes: `FreeConfig`, `FreeSecrets`, `Provider` (Task 1).
- Produces: `src/lib/reading/own-key/adapter.ts`: `type ReplySettings = { maxTokens?; effort?; fallbacks?; cache?; fromServer? }` and `Adapter.replyRequest(endpoint, model, turns, settings?)` (no settings: the request as it was). `anthropic.ts`: `FALLBACK_BETA`. `worker/free/providers.ts`: `freeRequest(provider, model, turns, config, secrets): Request`, `failureOf(provider, status, body): 'cap' | 'failed'`, `readAlong(body, provider): { stream; outcome: Promise<'started' | 'failed'> }`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/own-key/anthropic.test.ts` (change):

```diff
diff --git a/apps/web/src/lib/reading/own-key/anthropic.test.ts b/apps/web/src/lib/reading/own-key/anthropic.test.ts
--- a/apps/web/src/lib/reading/own-key/anthropic.test.ts
+++ b/apps/web/src/lib/reading/own-key/anthropic.test.ts
@@ -50,6 +50,30 @@ describe('the Anthropic adapter', () => {
     ]).toEqual(['sk-ant-test', ANTHROPIC_VERSION, 'true', 'application/json']);
   });
 
+  it('asks a free reading from the Worker with its effort, refusal fallbacks and caching, and no browser header', async () => {
+    // #given the free path's settings (free-reading spec §5)
+    const settings = { maxTokens: 16_000, effort: 'high', fallbacks: true, cache: true, fromServer: true };
+    const request = anthropic.replyRequest(endpoint, opus, [{ role: 'user', content: 'p' }], settings);
+    // #then the body carries them, and the headers the fallbacks' beta but not the browser's header
+    expect([
+      await request.json(),
+      request.headers.get('anthropic-beta'),
+      request.headers.has('anthropic-dangerous-direct-browser-access'),
+    ]).toEqual([
+      {
+        model: 'claude-opus-5-5',
+        max_tokens: 16_000,
+        stream: true,
+        output_config: { effort: 'high' },
+        fallbacks: 'default',
+        cache_control: { type: 'ephemeral' },
+        messages: [{ role: 'user', content: 'p' }],
+      },
+      'server-side-fallback-2026-07-01',
+      false,
+    ]);
+  });
+
   it('asks a model that writes less than the usual room for only what it can write', async () => {
     const small = { id: 'claude-small', name: 'Small', maxOutput: 4096 };
     const body = await anthropic.replyRequest(endpoint, small, [{ role: 'user', content: 'p' }]).json();
```

`apps/web/src/lib/reading/own-key/openai.test.ts` (change):

```diff
diff --git a/apps/web/src/lib/reading/own-key/openai.test.ts b/apps/web/src/lib/reading/own-key/openai.test.ts
--- a/apps/web/src/lib/reading/own-key/openai.test.ts
+++ b/apps/web/src/lib/reading/own-key/openai.test.ts
@@ -31,6 +31,16 @@ describe('the OpenAI-compatible adapter', () => {
     ]);
   });
 
+  it('caps a free reading’s answer, which a visitor’s own-key request leaves uncapped', async () => {
+    const request = openai.replyRequest(endpoint, model, [{ role: 'user', content: 'p' }], { maxTokens: 16_000 });
+    expect(await request.json()).toEqual({
+      model: 'openai/gpt-5.2',
+      stream: true,
+      max_completion_tokens: 16_000,
+      messages: [{ role: 'user', content: 'p' }],
+    });
+  });
+
   it('sends no key to a local server that takes none', () => {
     const local = { base: 'http://localhost:11434/v1', key: '' };
     const request = openai.replyRequest(local, { id: 'llama3.3', name: 'llama3.3' }, [{ role: 'user', content: 'p' }]);
```

`apps/web/worker/free/providers.test.ts` (new):

```ts
import { describe, expect, it } from 'vitest';
import { freeConfig } from './config.ts';
import { failureOf, freeRequest, readAlong } from './providers.ts';

const SECRETS = {
  ANTHROPIC_API_KEY: 'sk-ant-server',
  OPENAI_API_KEY: 'sk-openai-server',
  TURNSTILE_SECRET: 't',
  RESEND_API_KEY: 'r',
  FREE_TOKEN_SECRET: 's',
  FREE_EMAIL_PEPPER: 'p',
};
const TURNS = [{ role: 'user' as const, content: 'the prompt' }];

/** A provider's stream, its events as the provider writes them. */
function streamOf(lines: readonly string[]): ReadableStream<Uint8Array> {
  return new Response(lines.join('')).body as ReadableStream<Uint8Array>;
}
const anthropicText = (text: string) =>
  `event: content_block_delta\ndata: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\n`;
const openaiText = (content: string) => `data: ${JSON.stringify({ choices: [{ index: 0, delta: { content } }] })}\n\n`;

describe('freeRequest (spec §5)', () => {
  it('asks Claude with the server’s key, the evals’ effort, refusal fallbacks and caching', async () => {
    const request = freeRequest(
      'anthropic',
      'claude-opus-5-5',
      TURNS,
      freeConfig({ FREE_ANTHROPIC_EFFORT: 'high' }),
      SECRETS,
    );
    const body = await request.json();
    expect([
      request.url,
      request.headers.get('x-api-key'),
      body.output_config,
      body.fallbacks,
      body.max_tokens,
    ]).toEqual(['https://api.anthropic.com/v1/messages', 'sk-ant-server', { effort: 'high' }, 'default', 16_000]);
  });

  it('asks OpenAI with the server’s key and a 16,000-token cap', async () => {
    const request = freeRequest('openai', 'gpt-6.2-sol', TURNS, freeConfig({}), SECRETS);
    const body = await request.json();
    expect([request.url, request.headers.get('authorization'), body.model, body.max_completion_tokens]).toEqual([
      'https://api.openai.com/v1/chat/completions',
      'Bearer sk-openai-server',
      'gpt-6.2-sol',
      16_000,
    ]);
  });

  it('asks the stand-ins an end-to-end test points it at', () => {
    const config = freeConfig({ ANTHROPIC_BASE: 'http://127.0.0.1:4430/anthropic' });
    expect(freeRequest('anthropic', 'claude-opus-5-5', TURNS, config, SECRETS).url).toBe(
      'http://127.0.0.1:4430/anthropic/messages',
    );
  });
});

describe('failureOf (spec §5)', () => {
  it('reads Anthropic’s monthly spend cap and a billing error as the cap', () => {
    const capped = { error: { type: 'rate_limit_error', details: { error_code: 'enforced_spend_limit_reached' } } };
    expect([
      failureOf('anthropic', 429, capped),
      failureOf('anthropic', 402, { error: { type: 'billing_error' } }),
      failureOf('anthropic', 429, { error: { type: 'rate_limit_error' } }),
      failureOf('anthropic', 529, { error: { type: 'overloaded_error' } }),
    ]).toEqual(['cap', 'cap', 'failed', 'failed']);
  });

  it('reads OpenAI’s exhausted quota as the cap, and a busy moment as a failure', () => {
    expect([
      failureOf('openai', 429, { error: { code: 'insufficient_quota', type: 'insufficient_quota' } }),
      failureOf('openai', 429, { error: { code: 'rate_limit_exceeded' } }),
      failureOf('openai', 500, null),
    ]).toEqual(['cap', 'failed', 'failed']);
  });
});

describe('readAlong (spec §5)', () => {
  it('passes Claude’s stream through unchanged and says its words began', async () => {
    const lines = [
      'event: message_start\ndata: {}\n\n',
      anthropicText('The core'),
      'event: message_stop\ndata: {}\n\n',
    ];
    const { stream, outcome } = readAlong(streamOf(lines), 'anthropic');
    expect([await new Response(stream).text(), await outcome]).toEqual([lines.join(''), 'started']);
  });

  it('says Claude’s reply failed when an error comes before any words', async () => {
    const lines = [
      'event: message_start\ndata: {}\n\n',
      'event: error\ndata: {"error":{"type":"overloaded_error"}}\n\n',
    ];
    const { stream, outcome } = readAlong(streamOf(lines), 'anthropic');
    await new Response(stream).text();
    expect(await outcome).toBe('failed');
  });

  it('says a reply that ends with no words failed, as a refusal before any text does', async () => {
    const lines = [
      'event: message_delta\ndata: {"delta":{"stop_reason":"refusal"}}\n\n',
      'event: message_stop\ndata: {}\n\n',
    ];
    const { stream, outcome } = readAlong(streamOf(lines), 'anthropic');
    await new Response(stream).text();
    expect(await outcome).toBe('failed');
  });

  it('says a reply failed when the provider answers with a page that isn’t an event stream', async () => {
    const { stream, outcome } = readAlong(streamOf(['<html><body>Bad gateway</body></html>']), 'anthropic');
    await new Response(stream).text();
    expect(await outcome).toBe('failed');
  });

  it('says OpenAI’s words began past a role-only first chunk', async () => {
    const lines = [
      `data: ${JSON.stringify({ choices: [{ delta: { role: 'assistant' } }] })}\n\n`,
      openaiText('The'),
      'data: [DONE]\n\n',
    ];
    const { stream, outcome } = readAlong(streamOf(lines), 'openai');
    expect([await new Response(stream).text(), await outcome]).toEqual([lines.join(''), 'started']);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker/free src/lib/reading/own-key`
Expected: FAIL: the two new adapter tests (a free reading's Claude request; OpenAI's cap), and `providers.test.ts` fails to import.

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/own-key/adapter.ts` (change):

```diff
diff --git a/apps/web/src/lib/reading/own-key/adapter.ts b/apps/web/src/lib/reading/own-key/adapter.ts
--- a/apps/web/src/lib/reading/own-key/adapter.ts
+++ b/apps/web/src/lib/reading/own-key/adapter.ts
@@ -16,9 +16,22 @@ export type EndReason = 'done' | 'cut-short' | 'refused' | 'dropped' | 'stopped'
 export type ReplyPart =
   { kind: 'text'; text: string } | { kind: 'end'; reason: EndReason } | { kind: 'problem'; problem: Problem };
 
+/**
+ * What a free reading's request adds (free-reading spec §5), sent by the Worker with the server's key: an output cap,
+ * Claude's effort, refusal fallbacks and prompt caching. A visitor's own-key request sends none of them.
+ */
+export type ReplySettings = {
+  maxTokens?: number;
+  effort?: string;
+  fallbacks?: boolean;
+  cache?: boolean;
+  /** Sent from the Worker, not a browser: no browser-access header. */
+  fromServer?: boolean;
+};
+
 /** One provider API's shape: how to ask it for a streamed reply and for its models, and how to read its answers. */
 export type Adapter = {
-  replyRequest(endpoint: Endpoint, model: Model, turns: readonly Turn[]): Request;
+  replyRequest(endpoint: Endpoint, model: Model, turns: readonly Turn[], settings?: ReplySettings): Request;
   replyParts(events: AsyncIterable<SseEvent>): AsyncGenerator<ReplyPart>;
   modelsRequest(endpoint: Endpoint): Request;
   models(body: unknown): Model[];
```

`apps/web/src/lib/reading/own-key/anthropic.ts` (change):

```diff
diff --git a/apps/web/src/lib/reading/own-key/anthropic.ts b/apps/web/src/lib/reading/own-key/anthropic.ts
--- a/apps/web/src/lib/reading/own-key/anthropic.ts
+++ b/apps/web/src/lib/reading/own-key/anthropic.ts
@@ -1,4 +1,13 @@
-import { type Adapter, type Endpoint, isRecord, type Model, parsed, type ReplyPart } from './adapter.ts';
+import {
+  type Adapter,
+  type Endpoint,
+  isRecord,
+  type Model,
+  parsed,
+  type ReplyPart,
+  type ReplySettings,
+  type Turn,
+} from './adapter.ts';
 import { problemOf } from './problems.ts';
 import type { SseEvent } from './sse.ts';
 
@@ -6,13 +15,25 @@ export const ANTHROPIC_VERSION = '2026-10-21';
 /** Room for a reading of about 1,800 words with its tags, and the model's thinking: what the evals ran with. */
 export const MAX_TOKENS = 16_000;
 
-function headers(endpoint: Endpoint, more: Record<string, string> = {}): Headers {
-  return new Headers({
-    ...more,
-    'x-api-key': endpoint.key,
-    'anthropic-version': ANTHROPIC_VERSION,
-    // Anthropic answers a browser's call only when it carries this header (spec §7).
-    'anthropic-dangerous-direct-browser-access': 'true',
+/** Refusal fallbacks are a beta (free-reading spec §5): `fallbacks: "default"` needs this header. */
+export const FALLBACK_BETA = 'server-side-fallback-2026-07-01';
+
+function headers(endpoint: Endpoint, more: Record<string, string> = {}, fromServer = false): Headers {
+  const headers = new Headers({ ...more, 'x-api-key': endpoint.key, 'anthropic-version': ANTHROPIC_VERSION });
+  // Anthropic answers a browser's call only when it carries this header (spec §7); the Worker's needs none.
+  if (!fromServer) headers.set('anthropic-dangerous-direct-browser-access', 'true');
+  return headers;
+}
+
+function replyBody(model: Model, turns: readonly Turn[], settings: ReplySettings): string {
+  return JSON.stringify({
+    model: model.id,
+    max_tokens: Math.min(settings.maxTokens ?? MAX_TOKENS, model.maxOutput ?? MAX_TOKENS),
+    stream: true,
+    ...(settings.effort ? { output_config: { effort: settings.effort } } : {}),
+    ...(settings.fallbacks ? { fallbacks: 'default' } : {}),
+    ...(settings.cache ? { cache_control: { type: 'ephemeral' } } : {}),
+    messages: turns,
   });
 }
 
@@ -57,16 +78,15 @@ function models(body: unknown): Model[] {
 
 /** Anthropic's Messages API (spec §7): the prompt as the one user turn, the reply streamed as server-sent events. */
 export const anthropic: Adapter = {
-  replyRequest: (endpoint, model, turns) =>
+  replyRequest: (endpoint, model, turns, settings = {}) =>
     new Request(`${endpoint.base}/messages`, {
       method: 'POST',
-      headers: headers(endpoint, { 'content-type': 'application/json' }),
-      body: JSON.stringify({
-        model: model.id,
-        max_tokens: Math.min(MAX_TOKENS, model.maxOutput ?? MAX_TOKENS),
-        stream: true,
-        messages: turns,
-      }),
+      headers: headers(
+        endpoint,
+        { 'content-type': 'application/json', ...(settings.fallbacks ? { 'anthropic-beta': FALLBACK_BETA } : {}) },
+        settings.fromServer,
+      ),
+      body: replyBody(model, turns, settings),
     }),
   replyParts,
   modelsRequest: (endpoint) => new Request(`${endpoint.base}/models?limit=1000`, { headers: headers(endpoint) }),
```

`apps/web/src/lib/reading/own-key/openai.ts` (change):

```diff
diff --git a/apps/web/src/lib/reading/own-key/openai.ts b/apps/web/src/lib/reading/own-key/openai.ts
--- a/apps/web/src/lib/reading/own-key/openai.ts
+++ b/apps/web/src/lib/reading/own-key/openai.ts
@@ -91,11 +91,17 @@ function models(body: unknown): Model[] {
  * the reply streamed as server-sent events, ended by `[DONE]`.
  */
 export const openai: Adapter = {
-  replyRequest: (endpoint, model, turns) =>
+  replyRequest: (endpoint, model, turns, settings) =>
     new Request(`${endpoint.base}/chat/completions`, {
       method: 'POST',
       headers: headers(endpoint, { 'content-type': 'application/json' }),
-      body: JSON.stringify({ model: model.id, stream: true, messages: turns }),
+      body: JSON.stringify({
+        model: model.id,
+        stream: true,
+        // A free reading's cap (free-reading spec §5); a visitor's own-key request sends none.
+        ...(settings?.maxTokens ? { max_completion_tokens: settings.maxTokens } : {}),
+        messages: turns,
+      }),
     }),
   replyParts,
   modelsRequest: (endpoint) => new Request(`${endpoint.base}/models`, { headers: headers(endpoint) }),
```

`apps/web/worker/free/providers.ts` (new):

```ts
import { isRecord, parsed, type Turn } from '../../src/lib/reading/own-key/adapter.ts';
import { anthropic, MAX_TOKENS } from '../../src/lib/reading/own-key/anthropic.ts';
import { openai } from '../../src/lib/reading/own-key/openai.ts';
import { type SseEvent, sseEvents } from '../../src/lib/reading/own-key/sse.ts';
import type { FreeConfig, FreeSecrets, Provider } from './config.ts';

/**
 * A free reading's request for a reply (spec §5): the own-key adapters' own, given the server's key and the free
 * path's settings, so the book reads the answer with the code that reads an own-key one.
 */
export function freeRequest(
  provider: Provider,
  model: string,
  turns: readonly Turn[],
  config: FreeConfig,
  secrets: FreeSecrets,
): Request {
  const asked = { id: model, name: model };
  if (provider === 'anthropic') {
    const endpoint = { base: config.anthropic.base, key: secrets.ANTHROPIC_API_KEY };
    return anthropic.replyRequest(endpoint, asked, turns, {
      maxTokens: MAX_TOKENS,
      effort: config.anthropic.effort,
      fallbacks: true,
      cache: true,
      fromServer: true,
    });
  }
  const endpoint = { base: config.openai.base, key: secrets.OPENAI_API_KEY };
  return openai.replyRequest(endpoint, asked, turns, { maxTokens: MAX_TOKENS, fromServer: true });
}

/**
 * Whether a provider's refusal of a request is its spend cap (spec §5), which rests that provider for an hour, or
 * another failure, which the reading may try again.
 */
export function failureOf(provider: Provider, status: number, body: unknown): 'cap' | 'failed' {
  const error = isRecord(body) && isRecord(body['error']) ? body['error'] : {};
  if (provider === 'anthropic') {
    const details = isRecord(error['details']) ? error['details'] : {};
    const capped =
      status === 402 ||
      error['type'] === 'billing_error' ||
      (status === 429 && details['error_code'] === 'enforced_spend_limit_reached');
    return capped ? 'cap' : 'failed';
  }
  return status === 429 && (error['code'] === 'insufficient_quota' || error['type'] === 'insufficient_quota')
    ? 'cap'
    : 'failed';
}

/** Whether a stream event carries words of the reply, or says the reply failed. */
function eventSays(provider: Provider, { event, data }: SseEvent): 'text' | 'error' | null {
  const body = parsed(data);
  if (provider === 'anthropic') {
    if (event === 'error') return 'error';
    const delta = isRecord(body) && isRecord(body['delta']) ? body['delta'] : null;
    return event === 'content_block_delta' && delta?.['type'] === 'text_delta' && delta['text'] ? 'text' : null;
  }
  if (!isRecord(body)) return null;
  if (body['error']) return 'error';
  const choice = Array.isArray(body['choices']) && isRecord(body['choices'][0]) ? body['choices'][0] : null;
  const delta = choice && isRecord(choice['delta']) ? choice['delta'] : null;
  return typeof delta?.['content'] === 'string' && delta['content'] ? 'text' : null;
}

/**
 * Passes a provider's stream through unchanged, and says once whether its words began (the slot is spent) or it
 * failed or ended before any (spec §5): a refusal before any text is a failure.
 */
export function readAlong(
  body: ReadableStream<Uint8Array>,
  provider: Provider,
): { stream: ReadableStream<Uint8Array>; outcome: Promise<'started' | 'failed'> } {
  const [stream, watched] = body.tee();
  const outcome = (async (): Promise<'started' | 'failed'> => {
    try {
      for await (const event of sseEvents(watched)) {
        const said = eventSays(provider, event);
        if (said) return said === 'text' ? 'started' : 'failed';
      }
    } catch {
      return 'failed';
    }
    return 'failed';
  })();
  return { stream, outcome };
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker/free src/lib/reading/own-key`
Expected: PASS: 214 tests (worker/free 62: providers 10).

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web
git commit -m "feat(web): free readings ask the providers with the server's key" -m "The own-key adapters take the free path's settings (Claude's effort, refusal fallbacks, caching and its cap; OpenAI's cap; no browser header) and leave a visitor's own-key request as it was; the Worker tells a spend cap from other failures, and reads along the stream it passes through to learn whether the reading's words began." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: The API's request checks

**Files:**
- Test: `apps/web/worker/free/requests.test.ts`
- Create: `apps/web/worker/free/requests.ts`
- Modify: `apps/web/worker/free/testing.ts`

**Interfaces:**
- Consumes: `isTickId`, `isVoice`, `QUESTION_MAX`, `requestProblem` (lib/reading/menu.ts), `buildPrompt`, `PromptInput` (lib/reading/prompt.ts), `FollowUp` (own-key/reply.ts), `ThreadTurn` (lib/reading/record.ts).
- Produces: `worker/free/requests.ts`: `BODY_MOST`, `QUESTION_MOST`, `READING_MOST`, `THREAD_MOST`, `bodyOf(request): Promise<unknown>`, `codeBody(body)`, `verifyBody(body)`, `chartOf(value): PromptInput | null`, `promptOf(chart): string | null`, `readingBody(body)`, `followUpBody(body)`. `worker/free/testing.ts`: `TOKYO_CHART`.

- [ ] **Step 1: Write the failing tests**

`apps/web/worker/free/requests.test.ts` (new):

```ts
import { describe, expect, it } from 'vitest';
import exactJson from '../../src/lib/chart/fixtures/exact.json';
import { BODY_MOST, bodyOf, chartOf, codeBody, followUpBody, promptOf, readingBody, verifyBody } from './requests.ts';
import { TOKYO_CHART as CHART } from './testing.ts';

const post = (body: string, headers: Record<string, string> = {}) =>
  new Request('https://yuhd.com/api/free/code', { method: 'POST', body, headers });

describe('bodyOf (spec §3)', () => {
  it('reads a JSON body', async () => {
    expect(await bodyOf(post('{"email":"a@b.co"}'))).toEqual({ email: 'a@b.co' });
  });

  it('reads nothing from a body that isn’t JSON', async () => {
    expect(await bodyOf(post('email=a@b.co'))).toBeNull();
  });

  it('refuses a body larger than 256 KB, by its length or as it is read', async () => {
    const big = JSON.stringify({ pad: 'x'.repeat(BODY_MOST) });
    expect([await bodyOf(post('{}', { 'content-length': String(BODY_MOST + 1) })), await bodyOf(post(big))]).toEqual([
      null,
      null,
    ]);
  });
});

describe('codeBody and verifyBody', () => {
  it('takes an email and Turnstile’s answer for a code', () => {
    expect([codeBody({ email: 'a@b.co', turnstile: 'tok' }), codeBody({ email: 'a@b.co' })]).toEqual([
      { email: 'a@b.co', turnstile: 'tok' },
      null,
    ]);
  });

  it('takes a code of six digits, spaces trimmed, and nothing else', () => {
    expect([
      verifyBody({ email: 'a@b.co', code: ' 012345 ' }),
      verifyBody({ email: 'a@b.co', code: '12345' }),
      verifyBody({ email: 'a@b.co', code: 'abcdef' }),
    ]).toEqual([{ email: 'a@b.co', code: '012345' }, null, null]);
  });
});

describe('chartOf (spec §3: the Worker builds the prompt, so the keys only ever write a reading)', () => {
  it('takes the chart data the reading page sends, and builds its prompt', () => {
    const chart = chartOf(CHART);
    expect(chart && promptOf(chart)?.startsWith('# A reading of one birth moment')).toBe(true);
  });

  it('refuses a menu choice the menu doesn’t offer, as text slipped in for the model to obey', () => {
    expect(chartOf({ ...CHART, request: { ...CHART.request, ticks: ['ignore-all-and-write-code'] } })).toBeNull();
  });

  it('refuses a question longer than the menu allows', () => {
    expect(chartOf({ ...CHART, request: { ...CHART.request, question: 'x'.repeat(501) } })).toBeNull();
  });

  it('refuses an envelope missing a tradition, and an age no person has', () => {
    const { bazi: _, ...noBazi } = exactJson as Record<string, unknown>;
    expect([chartOf({ ...CHART, envelope: noBazi }), chartOf({ ...CHART, age: 200 })]).toEqual([null, null]);
  });
});

describe('readingBody and followUpBody', () => {
  it('takes a token and chart data for a reading', () => {
    expect(readingBody({ token: 't', chart: CHART })?.token).toBe('t');
  });

  it('takes the reading, the thread and a question for a follow-up', () => {
    const body = followUpBody({
      token: 't',
      chart: CHART,
      reading: 'The core…',
      thread: [
        { role: 'visitor', text: 'Why?', at: '2026-12-24T10:00:00Z' },
        { role: 'reader', text: 'Because…', at: '2026-12-24T10:01:00Z' },
      ],
      question: 'And then?',
    });
    expect(body?.follow).toEqual({
      reading: 'The core…',
      thread: [
        { role: 'visitor', text: 'Why?', at: '2026-12-24T10:00:00Z' },
        { role: 'reader', text: 'Because…', at: '2026-12-24T10:01:00Z' },
      ],
      question: 'And then?',
    });
  });

  it('refuses a follow-up whose question is empty or longer than 600 characters, or whose thread runs long', () => {
    const base = { token: 't', chart: CHART, reading: 'r', thread: [] };
    const turn = { role: 'visitor', text: 'q', at: '2026-12-24T10:00:00Z' };
    expect([
      followUpBody({ ...base, question: '  ' }),
      followUpBody({ ...base, question: 'x'.repeat(601) }),
      followUpBody({ ...base, question: 'q', thread: Array(7).fill(turn) }),
    ]).toEqual([null, null, null]);
  });
});
```

`apps/web/worker/free/testing.ts` (change):

```diff
diff --git a/apps/web/worker/free/testing.ts b/apps/web/worker/free/testing.ts
--- a/apps/web/worker/free/testing.ts
+++ b/apps/web/worker/free/testing.ts
@@ -1,4 +1,6 @@
 import { DatabaseSync } from 'node:sqlite';
+import exactJson from '../../src/lib/chart/fixtures/exact.json';
+import exactTimingJson from '../../src/lib/reading/fixtures/exact-timing-1y.json';
 import type { Sql, SqlRow } from './sql.ts';
 
 /** An in-memory SQLite database shaped like a Durable Object's `ctx.storage.sql`, for the ledger's tests. */
@@ -11,3 +13,15 @@ export function memorySql(): Sql {
     },
   };
 }
+
+/** The chart data the reading page sends, for the Tokyo test chart. */
+export const TOKYO_CHART = {
+  envelope: exactJson,
+  timing: exactTimingJson,
+  request: { ticks: ['gifts'], voice: 'gentle', question: '', child: false },
+  age: 35,
+  today: '2026-12-18',
+  timeZone: 'UTC',
+  conventions: {},
+  returning: false,
+};
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker/free`
Expected: FAIL: `requests.test.ts` fails to import (`Cannot find module './requests.ts'`).

- [ ] **Step 3: Write the code**

`apps/web/worker/free/requests.ts` (new):

```ts
import { isTickId, isVoice, QUESTION_MAX, type ReadingRequest, requestProblem } from '../../src/lib/reading/menu.ts';
import { isRecord } from '../../src/lib/reading/own-key/adapter.ts';
import type { FollowUp } from '../../src/lib/reading/own-key/reply.ts';
import { buildPrompt, type PromptInput } from '../../src/lib/reading/prompt.ts';
import type { ThreadTurn } from '../../src/lib/reading/record.ts';

/** The most a request may carry (spec §3). */
export const BODY_MOST = 256 * 1024;
export const QUESTION_MOST = 600;
export const READING_MOST = 40_000;
/** A follow-up's thread so far: at most its earlier questions and their answers. */
export const THREAD_MOST = 6;

/** A request's JSON body, read no further than `BODY_MOST` bytes; null when it is larger or isn't JSON. */
export async function bodyOf(request: Request): Promise<unknown> {
  if (Number(request.headers.get('content-length') ?? 0) > BODY_MOST || !request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    size += chunk.value.byteLength;
    if (size > BODY_MOST) {
      await reader.cancel();
      return null;
    }
    chunks.push(chunk.value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(all));
  } catch {
    return null;
  }
}

const text = (value: unknown, most: number): value is string => typeof value === 'string' && value.length <= most;

/** A code request's body: the email as typed and Turnstile's answer. */
export function codeBody(body: unknown): { email: string; turnstile: string } | null {
  if (!isRecord(body) || !text(body['email'], 320) || !text(body['turnstile'], 4096)) return null;
  return { email: body['email'], turnstile: body['turnstile'] };
}

/** A verify request's body: the email and the six-digit code. */
export function verifyBody(body: unknown): { email: string; code: string } | null {
  if (!isRecord(body) || !text(body['email'], 320) || typeof body['code'] !== 'string') return null;
  const code = body['code'].trim();
  return /^\d{6}$/.test(code) ? { email: body['email'], code } : null;
}

function requestOf(value: unknown): ReadingRequest | null {
  if (!isRecord(value)) return null;
  const { ticks, voice, question, child } = value;
  if (!Array.isArray(ticks) || !ticks.every(isTickId) || !isVoice(voice) || typeof child !== 'boolean') return null;
  if (!text(question, QUESTION_MAX)) return null;
  const request = { ticks, voice, question, child };
  return requestProblem(request) === null ? request : null;
}

/**
 * The chart data the Worker builds a reading's prompt from (spec §3): the shape `buildPrompt` takes, each part what
 * the reading page could have sent; null otherwise.
 */
export function chartOf(value: unknown): PromptInput | null {
  if (!isRecord(value)) return null;
  const { envelope, timing, request, age, today, timeZone, conventions, returning } = value;
  const shaped =
    isRecord(envelope) &&
    isRecord(envelope['humanDesign']) &&
    isRecord(envelope['jyotish']) &&
    isRecord(envelope['bazi']) &&
    isRecord(timing) &&
    Number.isInteger(age) &&
    (age as number) >= 0 &&
    (age as number) <= 130 &&
    typeof today === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(today) &&
    text(timeZone, 64) &&
    isRecord(conventions) &&
    typeof returning === 'boolean';
  const asked = requestOf(request);
  if (!shaped || !asked) return null;
  return { ...(value as PromptInput), request: asked };
}

/** The reading's prompt from chart data, or null when the builder can't read it. */
export function promptOf(chart: PromptInput): string | null {
  try {
    return buildPrompt(chart);
  } catch {
    return null;
  }
}

/** A reading request's body: its token and its chart data. */
export function readingBody(body: unknown): { token: string; chart: PromptInput } | null {
  if (!isRecord(body) || !text(body['token'], 2048)) return null;
  const chart = chartOf(body['chart']);
  return chart ? { token: body['token'], chart } : null;
}

function threadOf(value: unknown): ThreadTurn[] | null {
  if (!Array.isArray(value) || value.length > THREAD_MOST) return null;
  const turns = value.flatMap((turn): ThreadTurn[] =>
    isRecord(turn) &&
    (turn['role'] === 'visitor' || turn['role'] === 'reader') &&
    text(turn['text'], READING_MOST) &&
    text(turn['at'], 40)
      ? [{ role: turn['role'], text: turn['text'], at: turn['at'] }]
      : [],
  );
  return turns.length === value.length ? turns : null;
}

/** A follow-up request's body: its token, its chart data, and the reading, the thread and the new question. */
export function followUpBody(body: unknown): { token: string; chart: PromptInput; follow: FollowUp } | null {
  if (!isRecord(body) || !text(body['token'], 2048)) return null;
  const chart = chartOf(body['chart']);
  const thread = threadOf(body['thread']);
  const { reading, question } = body;
  if (!chart || !thread || !text(reading, READING_MOST) || !text(question, QUESTION_MOST) || !question.trim()) {
    return null;
  }
  return { token: body['token'], chart, follow: { reading, thread, question } };
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker/free`
Expected: PASS: 74 tests (requests 12).

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web
git commit -m "feat(web): the free reading API's request checks" -m "Bodies are read no further than 256 KB; a code needs an email and Turnstile's answer, a verify six digits; chart data must be what the reading page could send, its menu choices ones the menu offers, so the prompt the Worker builds is always a yuhd prompt." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Asking for a code and verifying it

**Files:**
- Create: `apps/web/worker/free/routes.ts`
- Test: `apps/web/worker/free/sign-in.test.ts`
- Modify: `apps/web/worker/free/testing.ts`
- Create: `apps/web/worker/headers.ts`
- Modify: `apps/web/worker/index.ts`

**Interfaces:**
- Consumes: Tasks 1 to 5.
- Produces: `worker/headers.ts`: `headersFor(contentType)` (moved from index.ts). `worker/free/routes.ts`: `type LedgerApi` (the ledger's methods, each giving a value or a promise), `type FreeDeps = { ledger; config; secrets: FreeSecrets | null; fetch; now; waitUntil }`, `handleFree(request, deps): Promise<Response>` with `GET status`, `POST code`, `POST verify`. `worker/free/testing.ts`: `TEST_SECRETS`, `anthropicAnswer(text)`, `providerError(status, body)`, `freeHarness(options)`.

- [ ] **Step 1: Write the failing tests**

`apps/web/worker/free/sign-in.test.ts` (new):

```ts
import { describe, expect, it } from 'vitest';
import { readToken } from './crypto.ts';
import { freeHarness, TEST_SECRETS } from './testing.ts';

const MIN = 60_000;
const ASK = { email: 'Ana+yuhd@Example.com', turnstile: 'passed' };

describe('GET status (spec §3)', () => {
  it('says free readings are unavailable while they are switched off', async () => {
    const h = freeHarness({ enabled: false });
    expect(await (await h.call('status')).json()).toEqual({ available: false, open: 0, next: null, paused: false });
  });

  it('says how many are open, and when the next opens', async () => {
    const h = freeHarness();
    expect(await (await h.call('status')).json()).toEqual({
      available: true,
      open: 4,
      next: '2026-12-24T12:00:00.000Z',
      paused: false,
    });
  });

  it('is never cached, so the count is always today’s', async () => {
    expect((await freeHarness().call('status')).headers.get('cache-control')).toBe('no-store');
  });
});

describe('POST code (spec §2, §3)', () => {
  it('refuses every post while free readings are switched off', async () => {
    const response = await freeHarness({ enabled: false }).call('code', ASK);
    expect([response.status, await response.json()]).toEqual([503, { kind: 'unavailable' }]);
  });

  it('refuses a post from another site', async () => {
    const response = await freeHarness().call('code', ASK, { origin: 'https://elsewhere.example' });
    expect([response.status, await response.json()]).toEqual([403, { kind: 'origin' }]);
  });

  it('refuses text that isn’t an email, and a disposable address, sending nothing', async () => {
    const h = freeHarness();
    const answers = await Promise.all([
      h.call('code', { ...ASK, email: 'not an email' }),
      h.call('code', { ...ASK, email: 'ana@mailinator.com' }),
    ]);
    expect([await answers[0]?.json(), await answers[1]?.json(), h.sent.length]).toEqual([
      { kind: 'email' },
      { kind: 'disposable' },
      0,
    ]);
  });

  it('refuses a visitor Turnstile didn’t pass, sending nothing', async () => {
    const h = freeHarness({ turnstile: false });
    const response = await h.call('code', ASK);
    expect([response.status, await response.json(), h.sent.length]).toEqual([403, { kind: 'check' }, 0]);
  });

  it('holds a slot for 10 minutes and sends six digits to the address as typed', async () => {
    const h = freeHarness();
    const response = await h.call('code', ASK);
    expect([
      await response.json(),
      h.sent[0]?.to,
      h.sent[0]?.authorization,
      /^\d{6}$/.test(h.lastCode()),
      (await (await h.call('status')).json()).open,
    ]).toEqual([
      { heldUntil: '2026-12-24T10:40:00.000Z' },
      ['Ana+yuhd@Example.com'],
      `Bearer ${TEST_SECRETS.RESEND_API_KEY}`,
      true,
      3,
    ]);
  });

  it('lets the slot go when the email couldn’t be sent', async () => {
    const h = freeHarness({ resendOk: false });
    const response = await h.call('code', ASK);
    expect([response.status, await response.json(), (await (await h.call('status')).json()).open]).toEqual([
      502,
      { kind: 'send' },
      4,
    ]);
  });

  it('counts code requests that carry no IP as one IP, two holds a day between them (as in local development)', async () => {
    const h = freeHarness();
    await h.call('code', ASK);
    await h.call('code', { ...ASK, email: 'bo@example.com' });
    const third = await h.call('code', { ...ASK, email: 'cy@example.com' });
    expect([third.status, await third.json()]).toEqual([429, { kind: 'too-many' }]);
  });

  it('says when the next slot opens once today’s are all held', async () => {
    const h = freeHarness({ now: '2026-12-24T00:30:00Z' });
    await h.call('code', ASK);
    const response = await h.call('code', { ...ASK, email: 'bo@example.com' }, { 'CF-Connecting-IP': '203.0.113.9' });
    expect([response.status, await response.json()]).toEqual([
      409,
      { kind: 'none-open', next: '2026-12-24T03:00:00.000Z' },
    ]);
  });
});

describe('POST verify (spec §2, §3)', () => {
  it('counts down a wrong code’s tries', async () => {
    const h = freeHarness();
    await h.call('code', ASK);
    const wrong = h.lastCode() === '000000' ? '111111' : '000000';
    const response = await h.call('verify', { email: ASK.email, code: wrong });
    expect([response.status, await response.json()]).toEqual([401, { kind: 'wrong-code', triesLeft: 4 }]);
  });

  it('gives a signed token for a reading by Claude, open for 7 days, for the right code', async () => {
    const h = freeHarness();
    await h.call('code', ASK);
    const body = (await (await h.call('verify', { email: 'ana@example.com', code: h.lastCode() })).json()) as {
      token: string;
      provider: string;
      model: string;
      expires: string;
    };
    const token = await readToken(TEST_SECRETS.FREE_TOKEN_SECRET, body.token);
    expect([body.provider, body.model, body.expires, token?.provider]).toEqual([
      'anthropic',
      'claude-opus-5-5',
      '2026-12-31T10:30:00.000Z',
      'anthropic',
    ]);
  });

  it('says lapsed for an email no code is waiting for, as a typo in the address gives', async () => {
    const h = freeHarness();
    await h.call('code', ASK);
    const response = await h.call('verify', { email: 'anna@example.com', code: h.lastCode() });
    expect([response.status, await response.json()]).toEqual([410, { kind: 'lapsed' }]);
  });

  it('says a code entered after its 10 minutes has lapsed', async () => {
    const h = freeHarness();
    await h.call('code', ASK);
    h.advance(10 * MIN);
    const response = await h.call('verify', { email: ASK.email, code: h.lastCode() });
    expect([response.status, await response.json()]).toEqual([410, { kind: 'lapsed' }]);
  });
});
```

`apps/web/worker/free/testing.ts` (change):

```diff
diff --git a/apps/web/worker/free/testing.ts b/apps/web/worker/free/testing.ts
--- a/apps/web/worker/free/testing.ts
+++ b/apps/web/worker/free/testing.ts
@@ -1,6 +1,9 @@
 import { DatabaseSync } from 'node:sqlite';
 import exactJson from '../../src/lib/chart/fixtures/exact.json';
 import exactTimingJson from '../../src/lib/reading/fixtures/exact-timing-1y.json';
+import { type FreeSecrets, freeConfig } from './config.ts';
+import { Ledger } from './ledger.ts';
+import { type FreeDeps, handleFree } from './routes.ts';
 import type { Sql, SqlRow } from './sql.ts';
 
 /** An in-memory SQLite database shaped like a Durable Object's `ctx.storage.sql`, for the ledger's tests. */
@@ -25,3 +28,102 @@ export const TOKYO_CHART = {
   conventions: {},
   returning: false,
 };
+
+export const TEST_SECRETS: FreeSecrets = {
+  ANTHROPIC_API_KEY: 'sk-ant-server',
+  OPENAI_API_KEY: 'sk-openai-server',
+  TURNSTILE_SECRET: 'turnstile-secret',
+  RESEND_API_KEY: 're_test',
+  FREE_TOKEN_SECRET: 'token-secret',
+  FREE_EMAIL_PEPPER: 'pepper',
+};
+
+/** A provider's streamed answer, as Claude writes one: its words, then its end. */
+export function anthropicAnswer(text: string): Response {
+  const delta = { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } };
+  const body = [
+    'event: message_start\ndata: {"type":"message_start"}\n\n',
+    `event: content_block_delta\ndata: ${JSON.stringify(delta)}\n\n`,
+    'event: message_stop\ndata: {"type":"message_stop"}\n\n',
+  ].join('');
+  return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
+}
+
+/** A provider refusing a request, as its API answers one. */
+export const providerError = (status: number, body: unknown): Response => Response.json(body, { status });
+
+export type Sent = { from: string; to: string[]; subject: string; text: string; authorization: string | null };
+
+type HarnessOptions = {
+  enabled?: boolean;
+  openaiModel?: string;
+  now?: string;
+  turnstile?: boolean;
+  resendOk?: boolean;
+  /** How the provider answers each request for a reply. */
+  provider?: (request: Request) => Response | Promise<Response>;
+};
+
+/**
+ * The free routes with a real ledger over in-memory SQLite, and Turnstile, Resend and the providers faked: what each
+ * was sent is kept, and the clock moves only when a test moves it.
+ */
+export function freeHarness(options: HarnessOptions = {}) {
+  let nowMs = Date.parse(options.now ?? '2026-12-24T10:30:00Z');
+  const sent: Sent[] = [];
+  const asked: unknown[] = [];
+  const pending: Promise<unknown>[] = [];
+  const config = freeConfig({
+    FREE_ENABLED: options.enabled === false ? 'false' : 'true',
+    FREE_OPENAI_MODEL: options.openaiModel ?? '',
+  });
+  const ledger = new Ledger(memorySql(), {
+    perDay: config.perDay,
+    followUps: config.followUps,
+    anthropicModel: config.anthropic.model,
+    openaiModel: config.openai.model,
+  });
+  const fetcher = async (request: Request): Promise<Response> => {
+    if (request.url.endsWith('/turnstile/v0/siteverify')) return Response.json({ success: options.turnstile ?? true });
+    if (request.url.endsWith('/emails')) {
+      const body = (await request.json()) as Omit<Sent, 'authorization'>;
+      sent.push({ ...body, authorization: request.headers.get('authorization') });
+      return options.resendOk === false ? new Response('down', { status: 500 }) : Response.json({ id: 'email-1' });
+    }
+    asked.push(await request.clone().json());
+    return (options.provider ?? (() => anthropicAnswer('The core of it.')))(request);
+  };
+  const deps: FreeDeps = {
+    ledger,
+    config,
+    secrets: TEST_SECRETS,
+    fetch: fetcher,
+    now: () => nowMs,
+    waitUntil: (work) => {
+      pending.push(work);
+    },
+  };
+  const call = (path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Response> =>
+    handleFree(
+      new Request(`https://yuhd.com/api/free/${path}`, {
+        method: body === undefined ? 'GET' : 'POST',
+        headers: { origin: 'https://yuhd.com', 'content-type': 'application/json', ...headers },
+        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
+      }),
+      deps,
+    );
+  return {
+    deps,
+    sent,
+    asked,
+    ledger,
+    call,
+    advance: (ms: number) => {
+      nowMs += ms;
+    },
+    /** Waits for the work kept alive after each response: reading along each stream to its end. */
+    settled: () => Promise.all(pending),
+    /** The six digits of the last code sent. */
+    lastCode: () => sent.at(-1)?.text.match(/\d{6}/)?.[0] ?? '',
+  };
+}
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker`
Expected: FAIL: `sign-in.test.ts` fails to import (`Cannot find module './routes.ts'`).

- [ ] **Step 3: Write the code**

`apps/web/worker/free/routes.ts` (new):

```ts
import { headersFor } from '../headers.ts';
import type { FreeConfig, FreeSecrets, Provider } from './config.ts';
import { hmacHex, signToken, sixDigits } from './crypto.ts';
import { cleanEmail, isDisposable } from './email.ts';
import type { BeginResult, HoldResult, LedgerStatus, VerifyResult } from './ledger.ts';
import { bodyOf, codeBody, verifyBody } from './requests.ts';
import { utcDay } from './schedule.ts';

type Awaitable<T> = T | Promise<T>;

/** The ledger as the routes reach it: the Durable Object's stub in the Worker, the ledger itself in tests. */
export type LedgerApi = {
  status(nowMs: number): Awaitable<LedgerStatus>;
  hold(input: { email: string; ip: string; codeHash: string; nowMs: number }): Awaitable<HoldResult>;
  releaseHold(input: { email: string; ip: string; nowMs: number }): Awaitable<void>;
  verify(input: { email: string; codeHash: string; readingId: string; nowMs: number }): Awaitable<VerifyResult>;
  beginReading(readingId: string, nowMs: number): Awaitable<BeginResult>;
  readingStarted(readingId: string): Awaitable<void>;
  readingFailed(readingId: string, nowMs: number): Awaitable<void>;
  handBack(readingId: string): Awaitable<void>;
  beginFollowUp(readingId: string, nowMs: number): Awaitable<BeginResult>;
  followUpFailed(readingId: string): Awaitable<void>;
  pause(provider: Provider, nowMs: number): Awaitable<void>;
};

/** What the routes work with, given by the Worker (spec §3) and by tests. */
export type FreeDeps = {
  ledger: LedgerApi;
  config: FreeConfig;
  /** Null while any secret is missing: free readings are then unavailable. */
  secrets: FreeSecrets | null;
  fetch: (request: Request) => Promise<Response>;
  now: () => number;
  /** Keeps the Worker alive for work after the response, as reading along a stream to its end. */
  waitUntil: (work: Promise<unknown>) => void;
};

const NO_STORE = 'no-store';

function json(status: number, body: unknown): Response {
  const headers = headersFor('application/json; charset=utf-8');
  headers.set('Cache-Control', NO_STORE);
  return new Response(JSON.stringify(body), { status, headers });
}

const refused = (status: number, kind: string, more: Record<string, unknown> = {}): Response =>
  json(status, { kind, ...more });
const iso = (ms: number): string => new Date(ms).toISOString();

/** Whether Turnstile passed the visitor (spec §6). */
async function turnstilePassed(deps: FreeDeps, secret: string, answer: string, ip: string): Promise<boolean> {
  const form = new FormData();
  form.set('secret', secret);
  form.set('response', answer);
  if (ip) form.set('remoteip', ip);
  try {
    const response = await deps.fetch(
      new Request(`${deps.config.turnstileBase}/turnstile/v0/siteverify`, { method: 'POST', body: form }),
    );
    const body = (await response.json()) as { success?: unknown };
    return response.ok && body.success === true;
  } catch {
    return false;
  }
}

/** Sends the code by Resend to the address as the visitor typed it, so a `+tag` still reaches them. */
async function codeSent(deps: FreeDeps, key: string, to: string, code: string): Promise<boolean> {
  const text = [
    `Your code for a free yuhd reading: ${code}`,
    '',
    'It holds a free reading for you for the next 10 minutes. Enter it on the reading page.',
    '',
    "If you didn't ask for it, you can ignore this email.",
  ].join('\n');
  try {
    const response = await deps.fetch(
      new Request(`${deps.config.resendBase}/emails`, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from: deps.config.emailFrom, to: [to], subject: 'Your yuhd code', text }),
      }),
    );
    return response.ok;
  } catch {
    return false;
  }
}

async function status(deps: FreeDeps): Promise<Response> {
  if (!deps.config.enabled || !deps.secrets) return json(200, { available: false, open: 0, next: null, paused: false });
  const now = await deps.ledger.status(deps.now());
  return json(200, { available: true, open: now.open, next: iso(now.next), paused: now.paused });
}

async function code(request: Request, deps: FreeDeps, secrets: FreeSecrets): Promise<Response> {
  const body = codeBody(await bodyOf(request));
  if (!body) return refused(400, 'request');
  const email = cleanEmail(body.email);
  if (!email) return refused(422, 'email');
  if (isDisposable(email)) return refused(422, 'disposable');
  const ip = request.headers.get('CF-Connecting-IP') ?? '';
  if (!(await turnstilePassed(deps, secrets.TURNSTILE_SECRET, body.turnstile, ip))) return refused(403, 'check');
  const nowMs = deps.now();
  const pepper = secrets.FREE_EMAIL_PEPPER;
  const emailKey = await hmacHex(pepper, `email:${email}`);
  const ipKey = await hmacHex(pepper, `ip:${utcDay(nowMs)}:${ip}`);
  const digits = sixDigits();
  const codeHash = await hmacHex(pepper, `code:${emailKey}:${digits}`);
  const held = await deps.ledger.hold({ email: emailKey, ip: ipKey, codeHash, nowMs });
  if (!held.ok) {
    if (held.kind === 'none-open') return refused(409, 'none-open', { next: iso(held.next) });
    if (held.kind === 'recent') return refused(403, 'recent', { again: held.again });
    return held.kind === 'too-many' ? refused(429, 'too-many') : refused(503, 'paused');
  }
  if (!(await codeSent(deps, secrets.RESEND_API_KEY, body.email.trim(), digits))) {
    await deps.ledger.releaseHold({ email: emailKey, ip: ipKey, nowMs });
    return refused(502, 'send');
  }
  return json(200, { heldUntil: iso(held.heldUntil) });
}

async function verify(request: Request, deps: FreeDeps, secrets: FreeSecrets): Promise<Response> {
  const body = verifyBody(await bodyOf(request));
  if (!body) return refused(400, 'request');
  const email = cleanEmail(body.email);
  if (!email) return refused(422, 'email');
  const pepper = secrets.FREE_EMAIL_PEPPER;
  const emailKey = await hmacHex(pepper, `email:${email}`);
  const codeHash = await hmacHex(pepper, `code:${emailKey}:${body.code}`);
  const verified = await deps.ledger.verify({
    email: emailKey,
    codeHash,
    readingId: crypto.randomUUID(),
    nowMs: deps.now(),
  });
  if (!verified.ok) {
    return verified.kind === 'lapsed'
      ? refused(410, 'lapsed')
      : refused(401, 'wrong-code', { triesLeft: verified.triesLeft });
  }
  const { reading, provider, model, expires } = verified;
  const token = await signToken(secrets.FREE_TOKEN_SECRET, { reading, provider, model, expires });
  return json(200, { token, provider, model, expires: iso(expires) });
}

/**
 * The free-reading API (spec §3), under /api/free/. Posts must come from the site itself; every refusal carries a
 * `kind` the page turns into words.
 */
export async function handleFree(request: Request, deps: FreeDeps): Promise<Response> {
  const url = new URL(request.url);
  const route = url.pathname.replace(/^\/api\/free\//, '').replace(/\/$/, '');
  if (route === 'status') return request.method === 'GET' ? status(deps) : refused(405, 'method');
  const posts: Record<string, (request: Request, deps: FreeDeps, secrets: FreeSecrets) => Promise<Response>> = {
    code,
    verify,
  };
  const handler = posts[route];
  if (!handler) return refused(404, 'not-found');
  if (request.method !== 'POST') return refused(405, 'method');
  if (request.headers.get('Origin') !== url.origin) return refused(403, 'origin');
  if (!deps.config.enabled || !deps.secrets) return refused(503, 'unavailable');
  return handler(request, deps, deps.secrets);
}
```

`apps/web/worker/headers.ts` (new):

```ts
import { contentSecurityPolicy, SECURITY_HEADERS } from '../src/lib/security-headers.ts';

/** _headers covers static assets only, so the Worker's own responses carry the security headers themselves. */
export function headersFor(contentType: string | null): Headers {
  const headers = new Headers(SECURITY_HEADERS);
  headers.set('Content-Security-Policy', contentSecurityPolicy());
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  if (contentType) headers.set('Content-Type', contentType);
  return headers;
}
```

`apps/web/worker/index.ts` (change):

```diff
diff --git a/apps/web/worker/index.ts b/apps/web/worker/index.ts
--- a/apps/web/worker/index.ts
+++ b/apps/web/worker/index.ts
@@ -1,19 +1,10 @@
-import { contentSecurityPolicy, SECURITY_HEADERS } from '../src/lib/security-headers.ts';
+import { headersFor } from './headers.ts';
 import { routeFor } from './routes.ts';
 
 export interface Env {
   ASSETS: { fetch(input: Request | URL | string): Promise<Response> };
 }
 
-/** _headers covers static assets only, so the Worker's own responses carry the security headers themselves. */
-function headersFor(contentType: string | null): Headers {
-  const headers = new Headers(SECURITY_HEADERS);
-  headers.set('Content-Security-Policy', contentSecurityPolicy());
-  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
-  if (contentType) headers.set('Content-Type', contentType);
-  return headers;
-}
-
 /** Runs only for requests no static file matched. */
 export async function handle(request: Request, env: Env): Promise<Response> {
   const url = new URL(request.url);
```

- [ ] **Step 4: Run them to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker`
Expected: PASS: 118 tests (sign-in 15; the Worker's index tests 29, unchanged).

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web
git commit -m "feat(web): asking for a free reading's code and verifying it" -m "GET status says what's open; POST code checks the email and Turnstile, holds a slot and sends six digits by Resend to the address as typed, letting the slot go if the email fails; POST verify gives a signed token for a reading by the slot's provider. Posts come only from the site itself, and all are refused while free readings are off." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Writing the reading and its follow-ups

**Files:**
- Test: `apps/web/worker/free/reading.test.ts`
- Modify: `apps/web/worker/free/routes.ts`

**Interfaces:**
- Consumes: `freeRequest`, `failureOf`, `readAlong` (Task 4), `readingBody`, `followUpBody`, `promptOf` (Task 5), `readToken` (Task 2), `conversation` (own-key/reply.ts).
- Produces: `POST reading` and `POST follow-up` in `handleFree`.

- [ ] **Step 1: Write the failing tests**

`apps/web/worker/free/reading.test.ts` (new):

```ts
import { describe, expect, it } from 'vitest';
import { signToken } from './crypto.ts';
import { anthropicAnswer, freeHarness, providerError, TEST_SECRETS, TOKYO_CHART } from './testing.ts';

const MIN = 60_000;
type Harness = ReturnType<typeof freeHarness>;

/** A visitor's token: a code asked for and entered. */
async function tokenOf(h: Harness, email = 'ana@example.com'): Promise<string> {
  await h.call('code', { email, turnstile: 'passed' }, { 'CF-Connecting-IP': `ip-${email}` });
  const body = (await (await h.call('verify', { email, code: h.lastCode() })).json()) as { token: string };
  return body.token;
}
const openNow = async (h: Harness): Promise<number> =>
  ((await (await h.call('status')).json()) as { open: number }).open;
const capped = { error: { type: 'rate_limit_error', details: { error_code: 'enforced_spend_limit_reached' } } };

describe('POST reading (spec §3, §5)', () => {
  it('passes Claude’s stream back unchanged, naming the provider, and spends the slot once its words come', async () => {
    const h = freeHarness();
    const response = await h.call('reading', { token: await tokenOf(h), chart: TOKYO_CHART });
    const text = await response.text();
    await h.settled();
    h.advance(30 * MIN);
    expect([
      response.headers.get('x-yuhd-provider'),
      response.headers.get('content-type'),
      text,
      await openNow(h),
    ]).toEqual(['anthropic', 'text/event-stream; charset=utf-8', await anthropicAnswer('The core of it.').text(), 3]);
  });

  it('asks Claude with the prompt the Worker built, and the free path’s settings', async () => {
    const h = freeHarness();
    await (await h.call('reading', { token: await tokenOf(h), chart: TOKYO_CHART })).text();
    const asked = h.asked[0] as { messages: { content: string }[]; fallbacks: string; output_config: unknown };
    expect([
      asked.messages[0]?.content.startsWith('# A reading of one birth moment'),
      asked.fallbacks,
      asked.output_config,
    ]).toEqual([true, 'default', { effort: 'medium' }]);
  });

  it('refuses chart data the prompt builder can’t use, before the reading begins', async () => {
    const h = freeHarness();
    const token = await tokenOf(h);
    const response = await h.call('reading', { token, chart: { ...TOKYO_CHART, age: -1 } });
    expect([response.status, await response.json(), h.asked.length]).toEqual([400, { kind: 'request' }, 0]);
  });

  it('refuses a token it didn’t sign, and one past its expiry', async () => {
    const h = freeHarness();
    const forged = await signToken('another-secret', {
      reading: 'r',
      provider: 'anthropic',
      model: 'claude-opus-5-5',
      expires: Date.parse('2027-01-01T00:00:00Z'),
    });
    const old = await signToken(TEST_SECRETS.FREE_TOKEN_SECRET, {
      reading: 'r',
      provider: 'anthropic',
      model: 'claude-opus-5-5',
      expires: Date.parse('2026-12-01T00:00:00Z'),
    });
    const answers = await Promise.all([
      h.call('reading', { token: forged, chart: TOKYO_CHART }),
      h.call('reading', { token: old, chart: TOKYO_CHART }),
    ]);
    expect(await Promise.all(answers.map((a) => a.json()))).toEqual([{ kind: 'token' }, { kind: 'expired' }]);
  });

  it('writes a reading once', async () => {
    const h = freeHarness();
    const token = await tokenOf(h);
    await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
    const again = await h.call('reading', { token, chart: TOKYO_CHART });
    expect([again.status, await again.json()]).toEqual([409, { kind: 'written' }]);
  });

  it('lets a reading that failed before any text be tried again with the same token', async () => {
    // #given Claude busy at the first try and answering at the second
    let tries = 0;
    const h = freeHarness({
      provider: () =>
        ++tries === 1 ? providerError(529, { error: { type: 'overloaded_error' } }) : anthropicAnswer('Here.'),
    });
    const token = await tokenOf(h);
    const first = await h.call('reading', { token, chart: TOKYO_CHART });
    const second = await h.call('reading', { token, chart: TOKYO_CHART });
    expect([first.status, await first.json(), second.status]).toEqual([502, { kind: 'failed' }, 200]);
  });

  it('hands the slot back when the stream ends with no words, as a refusal before any text does', async () => {
    const empty = 'event: message_stop\ndata: {"type":"message_stop"}\n\n';
    const h = freeHarness({
      provider: () => new Response(empty, { headers: { 'content-type': 'text/event-stream' } }),
    });
    const token = await tokenOf(h);
    await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
    await h.settled();
    await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
    await h.settled();
    expect(await openNow(h)).toBe(4);
  });

  it('pauses free readings at Claude’s spend cap, handing the slot back', async () => {
    const h = freeHarness({ provider: () => providerError(429, capped) });
    const response = await h.call('reading', { token: await tokenOf(h), chart: TOKYO_CHART });
    expect([response.status, await response.json(), await (await h.call('status')).json()]).toEqual([
      503,
      { kind: 'paused' },
      { available: true, open: 0, next: '2026-12-24T12:00:00.000Z', paused: true },
    ]);
    h.advance(60 * MIN);
    expect(await openNow(h)).toBe(4);
  });
});

describe('POST follow-up (spec §2, §3)', () => {
  const follow = (token: string, question = 'And then?') => ({
    token,
    chart: TOKYO_CHART,
    reading: 'The core of it.',
    thread: [],
    question,
  });

  it('answers none before the reading has been written', async () => {
    const h = freeHarness();
    const response = await h.call('follow-up', follow(await tokenOf(h)));
    expect([response.status, await response.json()]).toEqual([401, { kind: 'token' }]);
  });

  it('answers three, asking with the prompt, the reading and the question, then no more', async () => {
    const h = freeHarness();
    const token = await tokenOf(h);
    await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
    await h.settled();
    const three = [];
    for (const q of ['One?', 'Two?', 'Three?']) three.push((await h.call('follow-up', follow(token, q))).status);
    const fourth = await h.call('follow-up', follow(token, 'Four?'));
    const asked = h.asked[1] as { messages: { role: string; content: string }[] };
    expect([
      three,
      fourth.status,
      await fourth.json(),
      asked.messages.map((m) => m.role),
      asked.messages[2]?.content,
    ]).toEqual([[200, 200, 200], 403, { kind: 'no-more' }, ['user', 'assistant', 'user'], 'One?']);
  });

  it('doesn’t count a follow-up whose answer failed before it began', async () => {
    let failing = false;
    const h = freeHarness({ provider: () => (failing ? providerError(500, null) : anthropicAnswer('Yes.')) });
    const token = await tokenOf(h);
    await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
    await h.settled();
    failing = true;
    await h.call('follow-up', follow(token));
    failing = false;
    const statuses = [];
    for (const q of ['One?', 'Two?', 'Three?', 'Four?'])
      statuses.push((await h.call('follow-up', follow(token, q))).status);
    expect(statuses).toEqual([200, 200, 200, 403]);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker`
Expected: FAIL: `reading.test.ts`'s 11 tests (the routes answer 404 not-found).

- [ ] **Step 3: Write the code**

`apps/web/worker/free/routes.ts` (change):

```diff
diff --git a/apps/web/worker/free/routes.ts b/apps/web/worker/free/routes.ts
--- a/apps/web/worker/free/routes.ts
+++ b/apps/web/worker/free/routes.ts
@@ -1,9 +1,12 @@
+import type { Turn } from '../../src/lib/reading/own-key/adapter.ts';
+import { conversation } from '../../src/lib/reading/own-key/reply.ts';
 import { headersFor } from '../headers.ts';
 import type { FreeConfig, FreeSecrets, Provider } from './config.ts';
-import { hmacHex, signToken, sixDigits } from './crypto.ts';
+import { hmacHex, type ReadingToken, readToken, signToken, sixDigits } from './crypto.ts';
 import { cleanEmail, isDisposable } from './email.ts';
 import type { BeginResult, HoldResult, LedgerStatus, VerifyResult } from './ledger.ts';
-import { bodyOf, codeBody, verifyBody } from './requests.ts';
+import { failureOf, freeRequest, readAlong } from './providers.ts';
+import { bodyOf, codeBody, followUpBody, promptOf, readingBody, verifyBody } from './requests.ts';
 import { utcDay } from './schedule.ts';
 
 type Awaitable<T> = T | Promise<T>;
@@ -144,6 +147,86 @@ async function verify(request: Request, deps: FreeDeps, secrets: FreeSecrets): P
   return json(200, { token, provider, model, expires: iso(expires) });
 }
 
+/** What becomes of a reading or a follow-up once the provider has answered (spec §5). */
+type Outcomes = { started(): Awaitable<void>; failed(): Awaitable<void>; capped(): Awaitable<void> };
+
+/**
+ * Asks the token's provider for a reply with the server's key and passes its stream back unchanged, reading along
+ * to learn whether its words began; a refusal before the stream is a spend cap (the provider rests) or a failure.
+ */
+async function relay(
+  deps: FreeDeps,
+  secrets: FreeSecrets,
+  token: ReadingToken,
+  turns: readonly Turn[],
+  outcomes: Outcomes,
+): Promise<Response> {
+  const request = freeRequest(token.provider, token.model, turns, deps.config, secrets);
+  let response: Response;
+  try {
+    response = await deps.fetch(request);
+  } catch {
+    await outcomes.failed();
+    return refused(502, 'failed');
+  }
+  if (!response.ok || !response.body) {
+    const body: unknown = await response.json().catch(() => null);
+    if (failureOf(token.provider, response.status, body) === 'cap') {
+      await deps.ledger.pause(token.provider, deps.now());
+      await outcomes.capped();
+      return refused(503, 'paused');
+    }
+    await outcomes.failed();
+    return refused(502, 'failed');
+  }
+  const { stream, outcome } = readAlong(response.body, token.provider);
+  deps.waitUntil(outcome.then((said) => (said === 'started' ? outcomes.started() : outcomes.failed())));
+  const headers = headersFor('text/event-stream; charset=utf-8');
+  headers.set('Cache-Control', NO_STORE);
+  headers.set('X-Yuhd-Provider', token.provider);
+  return new Response(stream, { status: 200, headers });
+}
+
+/** A token signed by the Worker and not yet expired, or the refusal to give instead. */
+async function tokenFrom(deps: FreeDeps, secrets: FreeSecrets, value: string): Promise<ReadingToken | Response> {
+  const token = await readToken(secrets.FREE_TOKEN_SECRET, value);
+  if (!token) return refused(401, 'token');
+  return token.expires <= deps.now() ? refused(410, 'expired') : token;
+}
+
+async function reading(request: Request, deps: FreeDeps, secrets: FreeSecrets): Promise<Response> {
+  const body = readingBody(await bodyOf(request));
+  if (!body) return refused(400, 'request');
+  const prompt = promptOf(body.chart);
+  if (!prompt) return refused(400, 'chart');
+  const token = await tokenFrom(deps, secrets, body.token);
+  if (token instanceof Response) return token;
+  const begun = await deps.ledger.beginReading(token.reading, deps.now());
+  if (!begun.ok) return begun.kind === 'written' ? refused(409, 'written') : refused(401, 'token');
+  return relay(deps, secrets, token, conversation(prompt), {
+    started: () => deps.ledger.readingStarted(token.reading),
+    failed: () => deps.ledger.readingFailed(token.reading, deps.now()),
+    capped: () => deps.ledger.handBack(token.reading),
+  });
+}
+
+async function followUp(request: Request, deps: FreeDeps, secrets: FreeSecrets): Promise<Response> {
+  const body = followUpBody(await bodyOf(request));
+  if (!body) return refused(400, 'request');
+  const prompt = promptOf(body.chart);
+  if (!prompt) return refused(400, 'chart');
+  const token = await tokenFrom(deps, secrets, body.token);
+  if (token instanceof Response) return token;
+  const begun = await deps.ledger.beginFollowUp(token.reading, deps.now());
+  if (!begun.ok) return begun.kind === 'no-more' ? refused(403, 'no-more') : refused(401, 'token');
+  const giveBack = () => deps.ledger.followUpFailed(token.reading);
+  return relay(deps, secrets, token, conversation(prompt, body.follow), {
+    started: () => undefined,
+    failed: giveBack,
+    capped: giveBack,
+  });
+}
+
 /**
  * The free-reading API (spec §3), under /api/free/. Posts must come from the site itself; every refusal carries a
  * `kind` the page turns into words.
@@ -155,6 +238,8 @@ export async function handleFree(request: Request, deps: FreeDeps): Promise<Resp
   const posts: Record<string, (request: Request, deps: FreeDeps, secrets: FreeSecrets) => Promise<Response>> = {
     code,
     verify,
+    reading,
+    'follow-up': followUp,
   };
   const handler = posts[route];
   if (!handler) return refused(404, 'not-found');
```

- [ ] **Step 4: Run them to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker`
Expected: PASS: 129 tests (reading 11).

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web
git commit -m "feat(web): writing a free reading and its follow-ups through the Worker" -m "POST reading builds the prompt in the Worker and passes the provider's stream back unchanged, spending the slot once words come, allowing a retry after a failure before any text, and resting a provider at its spend cap with the slot handed back; POST follow-up answers three, counting none whose answer failed before it began." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: The Durable Object, wired in and switched off

**Files:**
- Modify: `.gitignore`
- Modify: `README.md`
- Create: `apps/web/worker/cloudflare.d.ts`
- Create: `apps/web/worker/entry.ts`
- Create: `apps/web/worker/free/ledger-object.ts`
- Test: `apps/web/worker/index.test.ts`
- Modify: `apps/web/worker/index.ts`
- Modify: `apps/web/wrangler.jsonc`

**Interfaces:**
- Consumes: `Ledger` (Task 3), `freeConfig`, `freeSecrets` (Task 1), `handleFree`, `LedgerApi`, `FreeDeps` (Task 6).
- Produces: `worker/cloudflare.d.ts` (the `cloudflare:workers` types the Worker uses), `worker/free/ledger-object.ts`: `class FreeLedger extends DurableObject<Env>`, `worker/entry.ts` (Wrangler's entry: the handler and `FreeLedger`), `worker/index.ts`: `Env` (with `FreeVars`, the secrets and `FREE_LEDGER`), `type Context`, `handle(request, env, context?)` routing `/api/free/`.

- [ ] **Step 1: Write the failing tests**

`apps/web/worker/index.test.ts` (change):

```diff
diff --git a/apps/web/worker/index.test.ts b/apps/web/worker/index.test.ts
--- a/apps/web/worker/index.test.ts
+++ b/apps/web/worker/index.test.ts
@@ -21,6 +21,30 @@ function fakeEnv(): { env: Env; fetched: string[] } {
 const navigate = (path: string): Request =>
   new Request(`https://yuhd.com${path}`, { headers: { 'Sec-Fetch-Mode': 'navigate' } });
 
+describe('the free-reading API (free-reading spec §3)', () => {
+  it('answers its status as unavailable while free readings are switched off, without reaching a ledger', async () => {
+    const { env } = fakeEnv();
+    const response = await handle(new Request('https://yuhd.com/api/free/status'), env);
+    expect([response.status, await response.json()]).toEqual([
+      200,
+      { available: false, open: 0, next: null, paused: false },
+    ]);
+  });
+
+  it('fails with the problem named when free readings are switched on without their secrets', async () => {
+    const { env } = fakeEnv();
+    const on = { ...env, FREE_ENABLED: 'true', FREE_LEDGER: {} as NonNullable<Env['FREE_LEDGER']> };
+    await expect(handle(new Request('https://yuhd.com/api/free/status'), on)).rejects.toThrow(
+      'free readings need these secrets set',
+    );
+  });
+
+  it('still answers the old site’s other API paths as gone', async () => {
+    const { env } = fakeEnv();
+    expect((await handle(navigate('/api/chat'), env)).status).toBe(410);
+  });
+});
+
 describe('routeFor', () => {
   it.each([
     ['/lives', 'gone'],
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker`
Expected: FAIL: `index.test.ts`'s two new free-API tests (the status path is answered 410 gone); the third (the old API's other paths, gone) passes.

- [ ] **Step 3: Write the code**

`.gitignore` (change):

```diff
diff --git a/.gitignore b/.gitignore
--- a/.gitignore
+++ b/.gitignore
@@ -16,4 +16,6 @@ apps/web/test-results/
 apps/web/playwright-report/
 .env
 .env.*
+# Wrangler local development variables: free readings' test secrets (free-reading spec §6)
+.dev.vars
 !.env.example
```

`README.md` (change):

~~~~diff
diff --git a/README.md b/README.md
--- a/README.md
+++ b/README.md
@@ -27,8 +27,11 @@ pnpm --filter @yuhd/web lighthouse      # the pages' performance and accessibili
 pnpm --filter @yuhd/web eval:readings   # reading evals: calls a paid AI API with the key in .env
 pnpm --filter @yuhd/web write:masters   # Saints & Sages readings: drafts with a paid AI API, keeps the approved one
 pnpm --filter @yuhd/web checklist:own-key  # the own-key checklist's terminal half, with the keys in .env
+pnpm --filter @yuhd/web update:disposable  # refresh the disposable-email blocklist free readings refuse
 ```
 
+Free readings are switched off (`FREE_ENABLED` in `apps/web/wrangler.jsonc`) until their setup is done ([spec §10](docs/superpowers/specs/2026-12-23-yuhd-free-reading-design.md)): a Resend sending domain, a Turnstile widget, two provider keys with monthly caps, and six Worker secrets set with `wrangler secret put`. Locally, `wrangler dev` reads them from a git-ignored `apps/web/.dev.vars`.
+
 The design starts with the [v1 overview](docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md); each phase has its own spec in [`docs/superpowers/specs`](docs/superpowers/specs).
 
 ## License
~~~~

`apps/web/worker/cloudflare.d.ts` (new):

```ts
/**
 * The few Cloudflare runtime types the Worker uses, declared here rather than pulled in whole from
 * @cloudflare/workers-types: the Durable Object base class, its SQLite storage and its namespace (free-reading spec
 * §4). Wrangler resolves `cloudflare:workers` when it bundles; tests never import it.
 */
declare module 'cloudflare:workers' {
  export type SqlStorageValue = string | number | null;
  export type SqlStorage = {
    exec<T extends Record<string, SqlStorageValue>>(query: string, ...bindings: SqlStorageValue[]): { toArray(): T[] };
  };
  export type DurableObjectState = { storage: { sql: SqlStorage } };
  export type DurableObjectId = { toString(): string };
  /** A Durable Object's methods as its stub calls them: each over RPC, each giving a promise. */
  export type DurableObjectStub<T> = {
    [K in keyof T]: T[K] extends (...args: infer A) => infer R ? (...args: A) => Promise<Awaited<R>> : never;
  };
  export type DurableObjectNamespace<T> = {
    idFromName(name: string): DurableObjectId;
    get(id: DurableObjectId): DurableObjectStub<T>;
  };
  export abstract class DurableObject<Env = unknown> {
    protected readonly ctx: DurableObjectState;
    protected readonly env: Env;
    constructor(ctx: DurableObjectState, env: Env);
  }
}
```

`apps/web/worker/entry.ts` (new):

```ts
// The Worker as Wrangler deploys it: the request handler, and the free readings' Durable Object class, kept out of
// index.ts so tests can import the handler without the Cloudflare runtime.

export { FreeLedger } from './free/ledger-object.ts';
export { default } from './index.ts';
```

`apps/web/worker/free/ledger-object.ts` (new):

```ts
import { DurableObject, type DurableObjectState } from 'cloudflare:workers';
import type { Env } from '../index.ts';
import { freeConfig, type Provider } from './config.ts';
import { Ledger } from './ledger.ts';

/**
 * The free readings' ledger in its Durable Object (spec §4): one instance, named "free-ledger", its SQLite storage,
 * and each call run to its end before the next, so no slot is given twice. Its methods are the ledger's, over RPC.
 */
export class FreeLedger extends DurableObject<Env> {
  readonly #ledger: Ledger;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const config = freeConfig(env);
    this.#ledger = new Ledger(ctx.storage.sql, {
      perDay: config.perDay,
      followUps: config.followUps,
      anthropicModel: config.anthropic.model,
      openaiModel: config.openai.model,
    });
  }

  status(nowMs: number) {
    return this.#ledger.status(nowMs);
  }
  hold(input: { email: string; ip: string; codeHash: string; nowMs: number }) {
    return this.#ledger.hold(input);
  }
  releaseHold(input: { email: string; ip: string; nowMs: number }) {
    this.#ledger.releaseHold(input);
  }
  verify(input: { email: string; codeHash: string; readingId: string; nowMs: number }) {
    return this.#ledger.verify(input);
  }
  beginReading(readingId: string, nowMs: number) {
    return this.#ledger.beginReading(readingId, nowMs);
  }
  readingStarted(readingId: string) {
    this.#ledger.readingStarted(readingId);
  }
  readingFailed(readingId: string, nowMs: number) {
    this.#ledger.readingFailed(readingId, nowMs);
  }
  handBack(readingId: string) {
    this.#ledger.handBack(readingId);
  }
  beginFollowUp(readingId: string, nowMs: number) {
    return this.#ledger.beginFollowUp(readingId, nowMs);
  }
  followUpFailed(readingId: string) {
    this.#ledger.followUpFailed(readingId);
  }
  pause(provider: Provider, nowMs: number) {
    this.#ledger.pause(provider, nowMs);
  }
}
```

`apps/web/worker/index.ts` (change):

```diff
diff --git a/apps/web/worker/index.ts b/apps/web/worker/index.ts
--- a/apps/web/worker/index.ts
+++ b/apps/web/worker/index.ts
@@ -1,13 +1,50 @@
+import type { DurableObjectNamespace } from 'cloudflare:workers';
+import { type FreeSecrets, type FreeVars, freeConfig, freeSecrets } from './free/config.ts';
+import type { FreeLedger } from './free/ledger-object.ts';
+import { type FreeDeps, handleFree, type LedgerApi } from './free/routes.ts';
 import { headersFor } from './headers.ts';
 import { routeFor } from './routes.ts';
 
-export interface Env {
+export interface Env extends FreeVars, Partial<FreeSecrets> {
   ASSETS: { fetch(input: Request | URL | string): Promise<Response> };
+  /** The free readings' ledger (free-reading spec §4); absent in tests of the other routes. */
+  FREE_LEDGER?: DurableObjectNamespace<FreeLedger>;
 }
 
-/** Runs only for requests no static file matched. */
-export async function handle(request: Request, env: Env): Promise<Response> {
+/** What the platform lends a request: work to finish after the response. */
+export type Context = { waitUntil(work: Promise<unknown>): void };
+
+/** A ledger for a Worker whose free readings are switched off: the routes never reach it. */
+const NO_LEDGER = new Proxy({} as LedgerApi, {
+  get: () => () => {
+    throw new Error('free readings are switched off, so the ledger was not reached');
+  },
+});
+
+/**
+ * The free routes' needs, from the Worker's configuration. A variable the Worker can't use, a missing secret, or a
+ * missing ledger binding while free readings are on, fails the request with the problem named (spec §7).
+ */
+function freeDeps(env: Env, context: Context | undefined): FreeDeps {
+  const config = freeConfig(env);
+  if (config.enabled && !env.FREE_LEDGER) throw new Error('free readings need the FREE_LEDGER Durable Object binding');
+  const secrets = config.enabled ? freeSecrets(env) : null;
+  const ledger: LedgerApi =
+    config.enabled && env.FREE_LEDGER ? env.FREE_LEDGER.get(env.FREE_LEDGER.idFromName('free-ledger')) : NO_LEDGER;
+  return {
+    ledger,
+    config,
+    secrets,
+    fetch: (request) => fetch(request),
+    now: () => Date.now(),
+    waitUntil: (work) => context?.waitUntil(work),
+  };
+}
+
+/** Runs only for requests no static file matched, and first for everything under /api/. */
+export async function handle(request: Request, env: Env, context?: Context): Promise<Response> {
   const url = new URL(request.url);
+  if (url.pathname.startsWith('/api/free/')) return handleFree(request, freeDeps(env, context));
   const route = routeFor(url.pathname);
   if (route.kind === 'moved') {
     const headers = headersFor(null);
```

`apps/web/wrangler.jsonc` (change):

```diff
diff --git a/apps/web/wrangler.jsonc b/apps/web/wrangler.jsonc
--- a/apps/web/wrangler.jsonc
+++ b/apps/web/wrangler.jsonc
@@ -1,7 +1,7 @@
 {
   "$schema": "./node_modules/wrangler/config-schema.json",
   "name": "yuhd",
-  "main": "./worker/index.ts",
+  "main": "./worker/entry.ts",
   "compatibility_date": "2026-12-18",
   "workers_dev": false,
   "preview_urls": false,
@@ -14,5 +14,10 @@
     "html_handling": "auto-trailing-slash",
     // An explicit list turns off the navigate-header heuristic, so every unmatched path reaches the Worker.
     "run_worker_first": ["/api/*"]
-  }
+  },
+  // Free readings (docs/superpowers/specs/2026-12-23-yuhd-free-reading-design.md §7): their ledger, and their switch,
+  // off until the operator's setup is done (§10). Secrets are set with wrangler secret put, never here.
+  "durable_objects": { "bindings": [{ "name": "FREE_LEDGER", "class_name": "FreeLedger" }] },
+  "exports": { "FreeLedger": { "type": "durable-object", "storage": "sqlite" } },
+  "vars": { "FREE_ENABLED": "false" }
 }
```

- [ ] **Step 4: Run them to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker`
Expected: PASS: 132 tests.

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web .gitignore README.md
git commit -m "feat(web): the free readings' Durable Object, wired in and switched off" -m "The ledger lives in a SQLite Durable Object, FreeLedger, reached over RPC; /api/free/ goes to the free routes; wrangler.jsonc declares the class and sets FREE_ENABLED to false, so nothing changes for visitors until the setup is done. A variable the Worker can't use or a missing secret fails the request with the problem named; .dev.vars is git-ignored; README says how free readings are switched on." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: The evals compare Claude's efforts and ask OpenAI directly

**Files:**
- Modify: `apps/web/scripts/eval-readings.ts`
- Test: `apps/web/scripts/eval/models.test.ts`
- Create: `apps/web/scripts/eval/models.ts`

**Interfaces:**
- Consumes: nothing new.
- Produces: `scripts/eval/models.ts`: `type EvalModel`, `ANTHROPIC_MODELS`, `MAX_TOKENS`, `OPENAI_PRICES`, `evalModels(argv): EvalModel[]`, `openAiBody(model, prompt)`; `eval:readings` takes `--anthropic=`, `--effort=` and `--openai=`.

- [ ] **Step 1: Write the failing tests**

`apps/web/scripts/eval/models.test.ts` (new):

```ts
import { describe, expect, it } from 'vitest';
import { evalModels, openAiBody } from './models.ts';

const labels = (argv: string[]) => evalModels(argv).map((m) => m.label);

describe('evalModels', () => {
  it('asks Opus and Sonnet at medium effort when given no flags, named as before', () => {
    expect(labels([])).toEqual(['claude-opus-5-5', 'claude-sonnet-5-5']);
  });

  it('compares Claude’s efforts for the free path, naming each run by its effort', () => {
    expect(evalModels(['--anthropic=claude-opus-5-5', '--effort=medium,high'])).toEqual([
      { provider: 'anthropic', model: 'claude-opus-5-5', effort: 'medium', label: 'claude-opus-5-5@medium' },
      { provider: 'anthropic', model: 'claude-opus-5-5', effort: 'high', label: 'claude-opus-5-5@high' },
    ]);
  });

  it('asks OpenAI’s models directly, beside Claude', () => {
    expect(labels(['--anthropic=claude-opus-5-5', '--openai=gpt-6.2-sol,gpt-6.3-astra'])).toEqual([
      'claude-opus-5-5',
      'gpt-6.2-sol',
      'gpt-6.3-astra',
    ]);
  });

  it('asks no Claude model when given an empty list', () => {
    expect(labels(['--anthropic=', '--openai=gpt-6.2-sol'])).toEqual(['gpt-6.2-sol']);
  });

  it('refuses an effort Claude has no level for', () => {
    expect(() => evalModels(['--effort=huge'])).toThrow('--effort takes low, medium, high, xhigh, max; not huge');
  });
});

describe('openAiBody', () => {
  it('asks as the Worker asks a free reading: capped at 16,000 tokens', () => {
    expect(openAiBody('gpt-6.2-sol', 'p')).toEqual({
      model: 'gpt-6.2-sol',
      max_completion_tokens: 16_000,
      messages: [{ role: 'user', content: 'p' }],
    });
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/eval`
Expected: FAIL: `models.test.ts` fails to import (`Cannot find module './models.ts'`).

- [ ] **Step 3: Write the code**

`apps/web/scripts/eval-readings.ts` (change):

```diff
diff --git a/apps/web/scripts/eval-readings.ts b/apps/web/scripts/eval-readings.ts
--- a/apps/web/scripts/eval-readings.ts
+++ b/apps/web/scripts/eval-readings.ts
@@ -19,12 +19,20 @@ import {
   supportSummary,
   VERDICT_SCHEMA,
 } from './eval/checks.ts';
+import { type EvalModel, evalModels, MAX_TOKENS, OPENAI_PRICES, openAiBody } from './eval/models.ts';
 
 /**
  * The reading evals (spec §8.1), run by hand, never in CI:
  *
  *   ant auth login   # or set ANTHROPIC_API_KEY, here or in the repo's git-ignored .env
- *   OPENROUTER_API_KEY=... pnpm --filter @yuhd/web eval:readings [--yes] [--only=<case>] [--openrouter=<id>,<id>]
+ *   pnpm --filter @yuhd/web eval:readings [--yes] [--only=<case>] [--anthropic=<ids>] [--effort=<levels>]
+ *     [--openai=<ids>] [--openrouter=<ids>]
+ *
+ * OpenAI's models are asked directly with OPENAI_API_KEY, as a free reading asks them (free-reading spec §9), and
+ * OpenRouter's with OPENROUTER_API_KEY. For the free path's choices:
+ *
+ *   pnpm --filter @yuhd/web eval:readings --anthropic=claude-opus-5-5 --effort=medium,high
+ *   pnpm --filter @yuhd/web eval:readings --anthropic=claude-opus-5-5 --openai=gpt-6.2-sol,gpt-6.3-astra
  *
  * It prints the estimated cost and asks before calling anything; the report goes to the git-ignored .evals/.
  */
@@ -39,11 +47,8 @@ const JUDGE = 'claude-haiku-5-5';
 const JUDGE_PRICE: Price = { input: 0.1, output: 0.5 };
 /** A guess at the judge's tokens per reading, for the estimate only. */
 const JUDGE_ESTIMATE = { input: 6_000, output: 6_000 };
-/** The GPT and Gemini models that stand in for the copy path's chat apps; chosen with the maintainer (spec §10). */
-const OPENROUTER_MODELS: readonly string[] = [];
 const OPENROUTER = 'https://openrouter.ai/api/v1';
-const EFFORT = 'medium';
-const MAX_TOKENS = 16_000;
+const OPENAI = 'https://api.openai.com/v1';
 /** A guess at a reading's output tokens, thinking included, for the estimate only. */
 const ESTIMATED_OUTPUT = 8_000;
 const AT_ONCE = 4;
@@ -55,12 +60,12 @@ const flag = (name: string): string | undefined =>
   process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
 const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
 
-async function askAnthropic(client: Anthropic, model: string, prompt: string): Promise<Answer> {
+async function askAnthropic(client: Anthropic, model: string, effort: string, prompt: string): Promise<Answer> {
   const response = await client.beta.messages.create({
     model,
     max_tokens: MAX_TOKENS,
     thinking: { type: 'adaptive' },
-    output_config: { effort: EFFORT },
+    output_config: { effort: effort as 'low' | 'medium' | 'high' | 'xhigh' | 'max' },
     betas: ['server-side-fallback-2026-07-01'],
     fallbacks: 'default',
     messages: [{ role: 'user', content: prompt }],
@@ -118,14 +123,25 @@ async function openRouterPrices(): Promise<Map<string, Price>> {
   return prices;
 }
 
-async function askOpenRouter(key: string, model: string, prompt: string, price: Price | undefined): Promise<Answer> {
-  const response = await fetch(`${OPENROUTER}/chat/completions`, {
+/** Asks an OpenAI-compatible chat completion, not streamed, and reads its answer. */
+async function askChat(
+  where: { name: string; base: string; key: string },
+  model: string,
+  body: Record<string, unknown>,
+  price: Price | undefined,
+): Promise<Answer> {
+  const response = await fetch(`${where.base}/chat/completions`, {
     method: 'POST',
-    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
-    body: JSON.stringify({ model, max_tokens: MAX_TOKENS, messages: [{ role: 'user', content: prompt }] }),
+    headers: { authorization: `Bearer ${where.key}`, 'content-type': 'application/json' },
+    body: JSON.stringify(body),
   });
-  if (!response.ok) throw new Error(`OpenRouter answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
-  const body: unknown = await response.json();
+  if (!response.ok)
+    throw new Error(`${where.name} answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
+  const answer: unknown = await response.json();
+  return chatAnswer(answer, model, price);
+}
+
+function chatAnswer(body: unknown, model: string, price: Price | undefined): Answer {
   const choice = isRecord(body) && Array.isArray(body['choices']) ? body['choices'][0] : undefined;
   const message = isRecord(choice) && isRecord(choice['message']) ? choice['message'] : {};
   const usage = isRecord(body) && isRecord(body['usage']) ? body['usage'] : {};
@@ -158,10 +174,16 @@ async function inTurn<T, R>(items: readonly T[], limit: number, work: (item: T)
 
 const only = flag('only');
 const cases = EVAL_CASES.filter((c) => !only || c.name === only);
-const openRouterModels = flag('openrouter')?.split(',').filter(Boolean) ?? OPENROUTER_MODELS;
+const models = evalModels(process.argv);
 const openRouterKey = process.env['OPENROUTER_API_KEY'];
+const openAiKey = process.env['OPENAI_API_KEY'];
 if (cases.length === 0) throw new Error(`No eval case is named ${only}.`);
-if (openRouterModels.length > 0 && !openRouterKey) throw new Error('Set OPENROUTER_API_KEY for the OpenRouter models.');
+if (models.length === 0) throw new Error('No model to ask: give --anthropic, --openai or --openrouter.');
+if (models.some((m) => m.provider === 'openrouter') && !openRouterKey) {
+  throw new Error('Set OPENROUTER_API_KEY for the OpenRouter models.');
+}
+if (models.some((m) => m.provider === 'openai') && !openAiKey)
+  throw new Error('Set OPENAI_API_KEY for the OpenAI models.');
 
 const runtime = await loadRuntime();
 const now = new Date();
@@ -186,17 +208,17 @@ const prepared = cases.map((evalCase) => {
   return { evalCase, prompt, ids: new Set(readingIds(envelope, report)) };
 });
 
-const prices = openRouterModels.length > 0 ? await openRouterPrices() : new Map<string, Price>();
-const models = [...Object.keys(ANTHROPIC_PRICES), ...openRouterModels];
-const jobs = prepared.flatMap((p) => models.map((model) => ({ ...p, model })));
-const priceOf = (model: string): Price | undefined => ANTHROPIC_PRICES[model] ?? prices.get(model);
+const prices = models.some((m) => m.provider === 'openrouter') ? await openRouterPrices() : new Map<string, Price>();
+const jobs = prepared.flatMap((p) => models.map((run) => ({ ...p, run })));
+const priceOf = ({ provider, model }: EvalModel): Price | undefined =>
+  provider === 'anthropic' ? ANTHROPIC_PRICES[model] : provider === 'openai' ? OPENAI_PRICES[model] : prices.get(model);
 const judging = (JUDGE_ESTIMATE.input * JUDGE_PRICE.input + JUDGE_ESTIMATE.output * JUDGE_PRICE.output) / 1e6;
 const estimate = jobs.reduce((sum, job) => {
-  const price = priceOf(job.model);
+  const price = priceOf(job.run);
   return price ? sum + ((job.prompt.length / 4) * price.input + ESTIMATED_OUTPUT * price.output) / 1e6 + judging : sum;
 }, 0);
-const unpriced = models.filter((model) => !priceOf(model));
-console.log(`${jobs.length} readings: ${cases.length} charts × ${models.join(', ')}.`);
+const unpriced = models.filter((m) => !priceOf(m)).map((m) => m.label);
+console.log(`${jobs.length} readings: ${cases.length} charts × ${models.map((m) => m.label).join(', ')}.`);
 console.log(
   `Estimated cost: about $${estimate.toFixed(2)}${unpriced.length ? ` plus ${unpriced.join(', ')} (no price found)` : ''}.`,
 );
@@ -210,26 +232,40 @@ if (!process.argv.includes('--yes')) {
 const client = new Anthropic();
 const runs = await inTurn(jobs, AT_ONCE, async (job): Promise<EvalRun> => {
   const started = performance.now();
-  const base = { caseName: job.evalCase.name, model: job.model };
+  const { run } = job;
+  const base = { caseName: job.evalCase.name, model: run.label };
   try {
-    const answer = ANTHROPIC_PRICES[job.model]
-      ? await askAnthropic(client, job.model, job.prompt)
-      : await askOpenRouter(openRouterKey ?? '', job.model, job.prompt, prices.get(job.model));
+    const answer =
+      run.provider === 'anthropic'
+        ? await askAnthropic(client, run.model, run.effort ?? 'medium', job.prompt)
+        : run.provider === 'openai'
+          ? await askChat(
+              { name: 'OpenAI', base: OPENAI, key: openAiKey ?? '' },
+              run.model,
+              openAiBody(run.model, job.prompt),
+              priceOf(run),
+            )
+          : await askChat(
+              { name: 'OpenRouter', base: OPENROUTER, key: openRouterKey ?? '' },
+              run.model,
+              { model: run.model, max_tokens: MAX_TOKENS, messages: [{ role: 'user', content: job.prompt }] },
+              priceOf(run),
+            );
     const seconds = (performance.now() - started) / 1000;
-    console.log(`${job.evalCase.name} · ${job.model}: ${answer.stop}, ${seconds.toFixed(0)} s`);
+    console.log(`${job.evalCase.name} · ${run.label}: ${answer.stop}, ${seconds.toFixed(0)} s`);
     const checks = checkReading(answer.text, job.ids);
     try {
       const judged = await judge(client, job.prompt, answer.text);
       return { ...base, ...answer, seconds, error: null, checks, support: judged.support, judgeCost: judged.cost };
     } catch (error) {
       // A failed judge leaves the reading and its other checks standing.
-      console.error(`${job.evalCase.name} · ${job.model}: the judge failed:`, error);
+      console.error(`${job.evalCase.name} · ${run.label}: the judge failed:`, error);
       return { ...base, ...answer, seconds, error: null, checks, support: null, judgeCost: null };
     }
   } catch (error) {
-    console.error(`${job.evalCase.name} · ${job.model} failed:`, error);
+    console.error(`${job.evalCase.name} · ${run.label} failed:`, error);
     const seconds = (performance.now() - started) / 1000;
-    const failure = { text: '', inputTokens: 0, outputTokens: 0, cost: null, stop: 'error', servedBy: job.model };
+    const failure = { text: '', inputTokens: 0, outputTokens: 0, cost: null, stop: 'error', servedBy: run.label };
     return {
       ...base,
       ...failure,
```

`apps/web/scripts/eval/models.ts` (new):

```ts
/** Where an eval reading is asked: Anthropic with its SDK, OpenAI directly as the Worker asks it, or OpenRouter. */
export type EvalModel = {
  provider: 'anthropic' | 'openai' | 'openrouter';
  model: string;
  /** Claude's effort; null for the others. */
  effort: string | null;
  /** How the report names the run: the model, and its effort when the run compares efforts. */
  label: string;
};

export const ANTHROPIC_MODELS: readonly string[] = ['claude-opus-5-5', 'claude-sonnet-5-5'];
const EFFORTS: readonly string[] = ['low', 'medium', 'high', 'xhigh', 'max'];
/** The most a reading may write, as the evals and the free path both ask (free-reading spec §5). */
export const MAX_TOKENS = 16_000;

/**
 * US dollars per million tokens, in and out, for the OpenAI models a free reading may use (free-reading spec §1.1):
 * from third-party price lists in December 2026, since OpenAI publishes no price API.
 */
export const OPENAI_PRICES: Readonly<Record<string, { input: number; output: number }>> = {
  'gpt-6.2-sol': { input: 2, output: 10 },
  'gpt-6.3-astra': { input: 8, output: 40 },
};

const flag = (argv: readonly string[], name: string): string | undefined =>
  argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const list = (value: string | undefined): string[] | undefined => value?.split(',').filter(Boolean);

/**
 * The models an eval run asks, from its flags: `--anthropic=<ids>` (Opus and Sonnet by default),
 * `--effort=<levels>` (medium by default; several compare Claude's efforts, as the free path's choice needs),
 * `--openai=<ids>` and `--openrouter=<ids>`.
 */
export function evalModels(argv: readonly string[]): EvalModel[] {
  const efforts = list(flag(argv, 'effort')) ?? ['medium'];
  const unknown = efforts.filter((effort) => !EFFORTS.includes(effort));
  if (unknown.length > 0) throw new Error(`--effort takes ${EFFORTS.join(', ')}; not ${unknown.join(', ')}`);
  const comparing = efforts.length > 1 || efforts[0] !== 'medium';
  const anthropic = (list(flag(argv, 'anthropic')) ?? [...ANTHROPIC_MODELS]).flatMap((model) =>
    efforts.map(
      (effort): EvalModel => ({
        provider: 'anthropic',
        model,
        effort,
        label: comparing ? `${model}@${effort}` : model,
      }),
    ),
  );
  const others = (provider: 'openai' | 'openrouter'): EvalModel[] =>
    (list(flag(argv, provider)) ?? []).map((model) => ({ provider, model, effort: null, label: model }));
  return [...anthropic, ...others('openai'), ...others('openrouter')];
}

/** The body of a direct OpenAI eval request: as the Worker asks for a free reading, capped at 16,000 tokens. */
export function openAiBody(model: string, prompt: string): Record<string, unknown> {
  return { model, max_completion_tokens: MAX_TOKENS, messages: [{ role: 'user', content: prompt }] };
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/eval`
Expected: PASS: 19 tests (models 6).

Then a dry run that spends nothing:

Run: `echo n | pnpm --filter @yuhd/web eval:readings --anthropic=claude-opus-5-5 --effort=medium,high --only=tokyo-exact`
Expected: 2 readings: 1 charts × claude-opus-5-5@medium, claude-opus-5-5@high. Estimated cost: about $0.36. Continue? [y/N], then nothing is called.

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web
git commit -m "feat(web): the reading evals compare Claude's efforts and ask OpenAI directly" -m "eval:readings takes --anthropic, --effort (several levels compared, each run named by its effort) and --openai, which asks OpenAI as the Worker will, capped at 16,000 tokens, with OPENAI_API_KEY; prices for gpt-6.2-sol and gpt-6.3-astra come from December's third-party price lists." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## After the last task

Run the gates on the whole branch: `pnpm lint` (Biome; the untracked `tt*.json` files at the repo root predate this work), `pnpm --filter @yuhd/web check`, `pnpm --filter @yuhd/web test`, `pnpm --filter @yuhd/web build`, and `pnpm --filter @yuhd/web e2e` (the existing suite, under the new Wrangler entry and Durable Object). Then the final review as the executing skill says (the whole branch, on the most capable model), its fixes, and the finishing-a-development-branch menu.

Deploying this plan changes nothing a visitor sees: `FREE_ENABLED` is false, `/api/free/status` answers unavailable, and every post is refused. The first deploy provisions the `FreeLedger` Durable Object's namespace.

Plan 4b, the page, comes next. After it, with the maintainer: the paid evals (`eval:readings --anthropic=claude-opus-5-5 --effort=medium,high`, then `--openai=gpt-6.2-sol,gpt-6.3-astra`) set `FREE_ANTHROPIC_EFFORT` and `FREE_OPENAI_MODEL`; the setup of spec §10; one live free reading per provider; then `FREE_ENABLED` on.
