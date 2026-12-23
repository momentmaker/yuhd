# yuhd phase 3b, part 2a: your own key, underneath — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Everything the own-key path stands on, ahead of its page: approved comps for the path; one server-sent-events parser and the two adapters (Anthropic Messages, OpenAI-compatible chat completions); a provider's errors as the problems spec §7 names, in plain words; one call that streams a reply, with Stop and follow-ups; the provider presets, with `connect-src` built from them; the models a key can use; keys held for the visit or remembered on the device; Connect OpenRouter; and two of Part 1's deferred minors (the class guard's blind spots, the chart image's fixed font wait).

**Architecture:** The own-key code is plain TypeScript with no DOM in `apps/web/src/lib/reading/own-key/` (Vitest's node project), and adds no runtime dependency (spec §8.3): adapters build `Request`s and read streamed events into words and an end, `fetch` is injected so every test uses a stand-in provider, and storage is injected too. The presets file is data only, so `security-headers.ts` (imported by the Worker and the headers script) can build `connect-src` from it. Nothing here is reachable from a page yet, except the policy's wider `connect-src` (the presets' origins only) and the chart image's new font wait. Task 1's comps are the design plan 2b builds.

**Tech Stack:** Astro 7.5.2, Svelte 5.61.1, TypeScript 6.0.3, Vitest 5.1.2 (node and browser projects, Chromium and WebKit), Playwright 1.66.0, the Fetch and Streams APIs, Web Crypto (SHA-256 for PKCE), `localStorage` and `sessionStorage`.

**Spec:** `docs/superpowers/specs/2026-12-21-yuhd-readings-3b-design.md` (binding): §7 (your own key), §4 (one user message, no system prompt), §8.2 (the stream parser, both adapters, and the test that a connection outside the presets is blocked) and §8.3 (no runtime dependency). This plan covers Part 2's build steps 1 to 3 (§9) and the code under steps 4 and 5: the stream with Stop and the errors, and follow-ups' turns. **Plan 2b**, written after Task 1's comps are approved, covers the page: the second path on `/reading`, key entry and Remember on this device with its warning, the model picker, Connect OpenRouter's return to the page, the reading streaming in with its complete tags checked as they arrive, Stop and "stopped early", the problems shown, follow-ups in the reading's thread, Forget everything dropping held keys in open tabs, the stand-in-provider e2e tests (a good stream, an error, a stop, for both adapters), the maintainer's per-provider checklist, the docs, and the finish. Part 2 ships when plan 2b is done, not before.

**Builds on:** Part 1, merged and live at `3463d75` (its first CI Lighthouse run held `/reading`'s budgets). The reading record already has what Part 2 needs: `source` (`own-key` with provider and model), `thread` and `stoppedEarly` (`lib/reading/record.ts`).

**The spec's open questions, answered** (§10, checked 2026-12-22 against each provider's documents, preflights from another origin, and Chromium 160 and WebKit 27.2 runs on a page at `https://example.com`):

1. OpenRouter's sign-in takes `limit`, which pre-fills a spending cap in US dollars that the visitor can still change. The pre-fill stays (Task 10, at $5).
2. All eight hosted presets answer a browser's call, error bodies included. Notes the tasks act on:
   - Anthropic answers only with its opt-in header, and refuses browsers outright for organizations under zero data retention or HIPAA (Task 3's `no-browser`).
   - Mistral's own chat endpoint streams a reasoning model's thinking as parts (Task 5).
   - xAI's documents now use `api.grok.com` (Task 7).
   - Safari blocks `http://localhost` from an https page as mixed content, so the local servers can't work in Safari; Chrome asks the visitor's leave to reach this device (Local Network Access). Task 3's words say both.
   - Two risks to carry into plan 2b's checklist:
     - xAI's preflight allows headers with `*`, which the Fetch standard says never covers `Authorization`. Browsers don't enforce that yet; Chromium 160 warns.
     - Every provider's documents advise against keys in browser code, and OpenRouter's against keeping one in `localStorage`. The spec chose both with its warning (§7).
3. Not this plan's (the eval models).

**Checked before handoff:** every task's code was built in a scratch copy of `main` at `3463d75`, one commit per task, and each commit's own tests and the type check were run at it (the counts are in each task's last run step). On the final tree:
- `pnpm lint` clean; `pnpm --filter @yuhd/web check` 0 errors and 0 warnings (858 files);
- `pnpm --filter @yuhd/web test`: 1,978 tests and the speed test (Part 1 ended at 1,880);
- `pnpm --filter @yuhd/web build`, then the full Playwright suite: 216 passed, 45 skipped by project;
- the engine untouched.

Found while building, and fixed in the tasks that own them:
- `TextDecoderStream`'s types don't fit `pipeThrough` under this TypeScript, so the parser decodes with a streaming `TextDecoder` (Task 2).
- WebKit counts a `style-src-attr` violation for each style attribute a `DOMParser` reads, in a document that never renders (Task 12, caught by the CSP test).
- WebKit draws an SVG image's words invisible until their font lands, a frame after `decode()`; Chromium's `decode()` waits for the fonts (measured; Task 12).
- Each CSP violation message quotes the whole policy, so a test can't look for a preset's name in them (Task 7).

**Part 1's deferred minors:**
- 9 and 2 are Tasks 11 and 12.
- 6 (an imported reading's notes and year figure come from today's chart until its rebuild answers) goes to plan 2b, which reworks the reading page.
- 4 (readings imported before the `imported` flag carry none) has no fix: nothing on a device tells such a reading from one made there. It is ruled out in Task 13.

## Global Constraints

- The prompt is what every path sends: "what the visitor copies, what the own-key path sends as a single user message with no system prompt" (spec §4).
- "Presets live in one repo file... `connect-src` is built from the preset file by `security-headers.ts`, so the policy and the presets cannot drift. Adding a provider means a pull request; arbitrary endpoints are not allowed" (§7).
- Keys: "held in memory by default; 'Remember on this device' is opt-in and stores the key in `localStorage`...; 'Forget everything' clears them" (§7).
- "Errors in plain words: key rejected; out of credit or too many requests; model not found; prompt too long; can't reach the provider" (§7).
- "Follow-ups are unlimited. Each sends the prompt, the reading and the thread so far" (§7).
- "The reading code adds no runtime dependency" (§8.3); `lib/reading` imports values only from `@yuhd/engine/ids` and `lib/chart`, and types from `@yuhd/engine` (§2.2).
- Never insert HTML: no `{@html}`, `innerHTML`, `outerHTML` or `insertAdjacentHTML` outside tests; no `setAttribute('style'` (the site's policy blocks it).
- Fixtures use only made-up people or people who have died; no real key, account or personal detail in any test.
- American English in code, comments, copy and commit messages; no linter warnings; Biome's formatting.
- Commit messages carry no backticks, double quotes or `$` (the shell reads them), and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Ports: e2e on 4417 (its config), Lighthouse on 4419, ad-hoc previews on 4420; never 3000 or 4321.

## Review Focus

1. **A key pasted from a document or a password manager** with spaces, a line break, typographic quotes or cut in two: a person expects to be told it isn't a key, never a "can't reach" from a header the browser refused to send. Pinned in Task 9 (`cleanKey`) and Task 6 (the request is built before the fetch's catch).
2. **A stream that breaks after the 200**: a provider's `error` event mid-reply (Anthropic overloaded, OpenRouter's error chunk), or a connection lost partway. A person expects the words so far kept and the reason said. Pinned in Tasks 4, 5 and 6.
3. **Stop at any moment**: before the provider answers, or mid-stream. A person expects the reply to end as stopped, with its words so far, and no problem shown. Pinned in Task 6.
4. **A models list that isn't only chat models, or lacks the recommended ones**: embeddings, speech and image models, Gemini's `models/` paths, a recommended ID retired. A person expects only models that can write the reading, the recommended first. Pinned in Tasks 5 and 8.
5. **An OpenRouter return that isn't this tab's**: a code with no verifier in this tab (another tab, a reload after the storage was cleared, a forged link), a refused or expired code, OpenRouter out of reach. A person expects nothing sent without the verifier, and a plain message to connect again. Pinned in Task 10.

## Files

```
apps/web/src/lib/reading/own-key/sse.ts          the server-sent-events parser (Task 2)
apps/web/src/lib/reading/own-key/problems.ts     a provider's errors, as problems in plain words (Task 3)
apps/web/src/lib/reading/own-key/adapter.ts      what both adapters share (Task 4)
apps/web/src/lib/reading/own-key/anthropic.ts    Anthropic Messages (Task 4)
apps/web/src/lib/reading/own-key/openai.ts       OpenAI-compatible chat completions (Task 5)
apps/web/src/lib/reading/own-key/reply.ts        one call to stream a reply; follow-ups' turns (Task 6)
apps/web/src/lib/reading/own-key/presets.ts      the providers, in one file (Task 7)
apps/web/src/lib/security-headers.ts             connect-src from the presets (Task 7)
apps/web/e2e/csp.spec.ts                         a provider outside the presets is blocked (Task 7)
apps/web/src/lib/reading/own-key/models.ts       the models a key can use (Task 8)
apps/web/src/lib/reading/own-key/keys.ts         keys held or remembered (Task 9)
apps/web/src/lib/reading/own-key/openrouter.ts   Connect OpenRouter (Task 10)
apps/web/src/components/component-classes.test.ts  the class guard (Task 11)
apps/web/src/components/reading/settle.ts        waiting for a drawing's words (Task 12)
apps/web/src/components/reading/chart-image.ts   the PNG drawn once its words are in (Task 12)
docs/design/3b-own-key/                          the approved comps (Task 1)
```

---

### Task 1: The own-key comps, approved (controller task, maintainer-gated)

Not dispatched to an implementer: the controller runs the Impeccable workflow with the maintainer in the session, as plan 1a's Task 1 did for the page. Plan 2b builds the own-key path from these comps. The approved comps' README says the own-key path "joins 'Take it to a chat' as a second path" (`docs/design/3b-reading/README.md`); nothing else about it is drawn yet.

**Files:**
- Create: `docs/design/3b-own-key/` (the comps and their README)

- [ ] **Step 1: Make the comps**

Invoke the `impeccable` skill with: "new-work: the own-key path of yuhd's /reading page, phase 3b Part 2 (spec docs/superpowers/specs/2026-12-21-yuhd-readings-3b-design.md §7). It joins 'Take it to a chat' as a second path on the page whose comps are approved in docs/design/3b-reading/, and must honor DESIGN.md and sit in that world. Data: the presets in apps/web/src/lib/reading/own-key/presets.ts, the problems' plain words in apps/web/src/lib/reading/own-key/problems.ts, a sample reading from docs/design/3b-reading/ streaming in, marked as a sample. Deliver comps at 390 px and 1440 px for: choosing between the two paths; the provider picker (eight hosted providers and two local servers) with the data note 'Your browser sends the prompt straight to <provider>. yuhd's server never sees your key or your chart.'; key entry with a link to the provider's key page; 'Remember on this device' with its warning (anyone using this browser can use the key, and any script running on the site could read it; the only script not served by yuhd.com is the maintainer's own Umami); 'Connect OpenRouter' (no key to copy, a pre-filled spending cap); the model picker, recommended models first; a reading streaming in, its complete tags checked as they arrive, with Stop; a reading stopped early, kept and marked so; each problem in its plain words (key rejected, out of credit or too many requests, model not found, prompt too long, can't reach the provider, a local server's start line with the browser's own rules, a key whose organization refuses browsers); follow-ups under a reading, as a thread." Follow the skill's own steps (context, playbook, craft floor).

- [ ] **Step 2 (GATE): The maintainer reviews the comps**

Show the comps to the maintainer and iterate until they explicitly approve. Record the approval, its date and the decisions in `docs/design/3b-own-key/README.md`, in the form of `docs/design/3b-reading/README.md`. Decisions to record include where the path choice sits in the menu, how a streaming reading looks before its first section, where Stop sits on a phone, and how the follow-up thread reads under a reading. Then commit:

```bash
git add docs/design/3b-own-key
git commit -m "docs: approved own-key comps for phase 3b" -m "The direction plan 2b builds: the second path beside Take it to a chat, the provider and model pickers, keys and Connect OpenRouter, a reading streaming in with Stop, the problems in plain words, and follow-ups, at phone and desktop sizes." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Tasks 2 to 12 don't depend on the comps and may run while the maintainer reviews them.

---

### Task 2: One server-sent-events parser

Both adapters stream, "through one server-sent-events parser" (spec §7). `sseEvents` reads a response body into events as the HTML standard's event stream format says: LF, CRLF and CR line ends (a CR split from its LF across two chunks included), any chunk boundary (inside a three-byte `⟦` included, decoded with a streaming `TextDecoder`), multi-line data, comments skipped (OpenRouter sends `: OPENROUTER PROCESSING` while it waits), the `id` and `retry` fields ignored, and a block with no data line given as no event. Two choices go past the standard: an event the stream ends without its blank line is still given, so a reading's last words are never dropped, and a reader that stops early cancels the stream, which lets its connection go.

**Files:**
- Create: `apps/web/src/lib/reading/own-key/sse.ts`
- Test: `apps/web/src/lib/reading/own-key/sse.test.ts`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: `SseEvent` (`event`, `data`) and `sseEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<SseEvent>` in `lib/reading/own-key/sse.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/own-key/sse.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { type SseEvent, sseEvents } from './sse.ts';

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

function streamOf(...chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
}

async function eventsOf(stream: ReadableStream<Uint8Array>): Promise<SseEvent[]> {
  const events: SseEvent[] = [];
  for await (const event of sseEvents(stream)) events.push(event);
  return events;
}

describe('sseEvents', () => {
  it('reads each event with its type and its data', async () => {
    const stream = streamOf(bytes('event: message_start\ndata: {"a":1}\n\nevent: message_stop\ndata: {}\n\n'));
    expect(await eventsOf(stream)).toEqual([
      { event: 'message_start', data: '{"a":1}' },
      { event: 'message_stop', data: '{}' },
    ]);
  });

  it('calls an event with no type a message, as chat completions send theirs', async () => {
    expect(await eventsOf(streamOf(bytes('data: {"x":1}\n\ndata: [DONE]\n\n')))).toEqual([
      { event: 'message', data: '{"x":1}' },
      { event: 'message', data: '[DONE]' },
    ]);
  });

  it("joins an event's data lines with newlines", async () => {
    expect(await eventsOf(streamOf(bytes('data: one\ndata: two\n\n')))).toEqual([
      { event: 'message', data: 'one\ntwo' },
    ]);
  });

  it('reads the same events wherever the network splits the bytes, inside a character included', async () => {
    // #given an event whose text holds ⟦ and ⟧, three bytes each in UTF-8
    const text = 'event: delta\ndata: {"text":"Moon ⟦jy:moon:sign:cancer⟧"}\n\n';
    const whole = bytes(text);
    const expected = [{ event: 'delta', data: '{"text":"Moon ⟦jy:moon:sign:cancer⟧"}' }];
    // #when it arrives in two pieces, cut at every byte
    const cuts = await Promise.all(
      Array.from({ length: whole.length - 1 }, (_, at) =>
        eventsOf(streamOf(whole.slice(0, at + 1), whole.slice(at + 1))),
      ),
    );
    // #then every cut reads as the whole
    expect(cuts.every((events) => JSON.stringify(events) === JSON.stringify(expected))).toBe(true);
  });

  it('takes CRLF and CR line ends as LF, a CR split from its LF included', async () => {
    const crlf = streamOf(bytes('data: a\r'), bytes('\n\r\ndata: b\r\rdata: c\n\n'));
    expect(await eventsOf(crlf)).toEqual([
      { event: 'message', data: 'a' },
      { event: 'message', data: 'b' },
      { event: 'message', data: 'c' },
    ]);
  });

  it('skips comments and the id and retry fields, and takes a field with no space after its colon', async () => {
    // #given OpenRouter's keep-alive comment between events
    const stream = streamOf(bytes(': OPENROUTER PROCESSING\n\nid: 7\nretry: 100\nevent:delta\ndata:{"t":1}\n\n'));
    expect(await eventsOf(stream)).toEqual([{ event: 'delta', data: '{"t":1}' }]);
  });

  it('gives no event for a block with no data line', async () => {
    expect(await eventsOf(streamOf(bytes('event: ping\n\ndata: x\n\n')))).toEqual([{ event: 'message', data: 'x' }]);
  });

  it('still gives the last event when the stream ends without its blank line', async () => {
    expect(await eventsOf(streamOf(bytes('data: last words')))).toEqual([{ event: 'message', data: 'last words' }]);
  });

  it('cancels the stream when its reader stops early, so the connection is let go', async () => {
    // #given a stream that would go on
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(bytes('data: more\n\n'));
      },
      cancel() {
        cancelled = true;
      },
    });
    // #when its reader takes one event and stops
    for await (const _event of sseEvents(stream)) break;
    // #then the stream was cancelled
    expect(cancelled).toBe(true);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/sse.test.ts`
Expected: FAIL: "Cannot find module './sse.ts'".

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/own-key/sse.ts`:

```ts
/** One server-sent event: its type ("message" when the stream names none) and its data, lines joined by newlines. */
export type SseEvent = { event: string; data: string };

const LINE_END = /\r\n|\r|\n/;

/** Reads a stream's lines into events, as the HTML standard's event stream format says. */
class EventReader {
  #type = '';
  #data: string[] | null = null;

  /** Takes one line; gives the event a blank line ends, if it has data. */
  line(line: string): SseEvent | null {
    if (line === '') {
      const event = this.#data === null ? null : { event: this.#type || 'message', data: this.#data.join('\n') };
      this.#type = '';
      this.#data = null;
      return event;
    }
    if (line.startsWith(':')) return null;
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '');
    if (field === 'event') this.#type = value;
    else if (field === 'data') this.#data = [...(this.#data ?? []), value];
    return null;
  }
}

/** The text's whole lines, and what is left: a CR at the very end may be half of a CRLF still on its way. */
function wholeLines(text: string): { lines: string[]; rest: string } {
  const lines: string[] = [];
  const ends = new RegExp(LINE_END, 'g');
  let start = 0;
  for (let end = ends.exec(text); end; end = ends.exec(text)) {
    if (end[0] === '\r' && end.index === text.length - 1) break;
    lines.push(text.slice(start, end.index));
    start = end.index + end[0].length;
  }
  return { lines, rest: text.slice(start) };
}

/**
 * The events of a server-sent-events stream, the one parser both adapters read through (spec §7). Comments (OpenRouter
 * sends ": OPENROUTER PROCESSING" while it waits) and the id and retry fields are skipped. An event the stream ends
 * without its blank line is still given, so a reading's last words are never dropped. Stopping early cancels the
 * stream, which lets its connection go.
 */
export async function* sseEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<SseEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const events = new EventReader();
  let rest = '';
  let reading = true;
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      const read = wholeLines(rest + decoder.decode(chunk.value, { stream: true }));
      rest = read.rest;
      for (const line of read.lines) {
        const event = events.line(line);
        if (event) yield event;
      }
    }
    reading = false;
    for (const line of [...(rest + decoder.decode()).split(LINE_END), '']) {
      const event = events.line(line);
      if (event) yield event;
    }
  } catch (error) {
    reading = false;
    throw error;
  } finally {
    if (reading) await reader.cancel();
  }
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/sse.test.ts`
Expected: PASS. (9 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/lib/reading/own-key/sse.test.ts apps/web/src/lib/reading/own-key/sse.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/own-key/sse.test.ts apps/web/src/lib/reading/own-key/sse.ts
git commit -m "feat(web): one server-sent-events parser for both own-key adapters" -m "Both providers stream their replies as server-sent events, so one parser reads them: any line end, any chunk boundary, comments skipped, the last event kept, and the stream let go when its reader stops." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 3: Problems in plain words

"Errors in plain words: key rejected; out of credit or too many requests; model not found; prompt too long; can't reach the provider", with a local server's start line (spec §7). Providers word their errors their own way, so `problemOf` reads them all: Anthropic's, OpenAI's and OpenRouter's `error` object, Gemini's list of one, xAI's and Ollama's `error` string, Mistral's `detail`. The HTTP status decides the kind; when it doesn't (a 400, or an error inside a stream after the 200), the error's own type and words do, and OpenRouter's numeric code stands for the status it names. Two kinds go past the spec's list: `unavailable` (the provider's own trouble, overloaded included) and `no-browser`, for Anthropic's 401 to organizations it never lets a browser call (zero data retention or HIPAA), which would otherwise read as a rejected key. `problemWords` says each in plain words, naming the provider and the model; a local server's line adds the browser's own rules (Chrome asks the visitor's leave to reach this device; Safari never allows an https page to reach `http://localhost`). The provider's own words are capped at 300 characters, so an error page can't flood the reading page.

**Files:**
- Create: `apps/web/src/lib/reading/own-key/problems.ts`
- Test: `apps/web/src/lib/reading/own-key/problems.test.ts`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: `ProblemKind`, `Problem` (`kind`, `said`), `ProblemProvider` (`name`, `keyPage`, `local?`: a preset has all three), `problemOf(status: number | null, body: unknown): Problem`, `problemWords(problem, provider, model): string` in `lib/reading/own-key/problems.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/own-key/problems.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { problemOf, problemWords } from './problems.ts';

describe('problemOf', () => {
  it("reads a rejected key from the status or the provider's own error type", () => {
    const anthropic = { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } };
    const openai = {
      error: { message: 'Incorrect API key provided', type: 'invalid_request_error', code: 'invalid_api_key' },
    };
    expect([problemOf(401, anthropic).kind, problemOf(401, openai).kind, problemOf(403, {}).kind]).toEqual([
      'key',
      'key',
      'key',
    ]);
  });

  it("reads Gemini's 400 for a bad key, which comes as a list, as a rejected key", () => {
    const gemini = [
      { error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT' } },
    ];
    expect(problemOf(400, gemini)).toEqual({ kind: 'key', said: 'API key not valid. Please pass a valid API key.' });
  });

  it('reads no credit and too many requests as one limit, a spend cap and a 400 about the balance included', () => {
    const spendCap = { type: 'error', error: { type: 'rate_limit_error', message: 'spend limit reached' } };
    const lowBalance = {
      type: 'error',
      error: { type: 'invalid_request_error', message: 'Your credit balance is too low' },
    };
    const quota = { error: { message: 'You exceeded your current quota', code: 'insufficient_quota' } };
    const openRouter = { error: { code: 402, message: 'Insufficient credits' } };
    expect(
      [problemOf(429, spendCap), problemOf(400, lowBalance), problemOf(429, quota), problemOf(402, openRouter)].map(
        (p) => p.kind,
      ),
    ).toEqual(['limit', 'limit', 'limit', 'limit']);
  });

  it('reads an unknown model from a 404 or from the words of a 400', () => {
    const missing = { type: 'error', error: { type: 'not_found_error', message: 'model: claude-nope' } };
    const unknown = { error: { message: 'The model `gpt-nope` does not exist', code: 'model_not_found' } };
    expect([problemOf(404, missing).kind, problemOf(400, unknown).kind]).toEqual(['model', 'model']);
  });

  it('reads a prompt longer than the model takes, from a 413 or from the words of a 400', () => {
    const long = {
      type: 'error',
      error: { type: 'invalid_request_error', message: 'prompt is too long: 210000 tokens > 200000 maximum' },
    };
    const context = {
      error: { message: "This model's maximum context length is 8192 tokens", code: 'context_length_exceeded' },
    };
    expect([problemOf(413, {}).kind, problemOf(400, long).kind, problemOf(400, context).kind]).toEqual([
      'too-long',
      'too-long',
      'too-long',
    ]);
  });

  it("reads the provider's own trouble, overloaded included, as unavailable", () => {
    const overloaded = { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } };
    expect([
      problemOf(529, overloaded).kind,
      problemOf(503, 'Service Unavailable').kind,
      problemOf(null, overloaded).kind,
    ]).toEqual(['unavailable', 'unavailable', 'unavailable']);
  });

  it('reads an error inside a stream by the HTTP status its code names, as OpenRouter words its errors', () => {
    const midStream = { error: { code: 402, message: 'Insufficient credits' } };
    expect(problemOf(null, midStream)).toEqual({ kind: 'limit', said: 'Insufficient credits' });
  });

  it("reads Ollama's error, a plain string, and keeps anything else as the provider's own words", () => {
    expect(problemOf(400, { error: 'something odd' })).toEqual({ kind: 'other', said: 'something odd' });
  });

  it("reads Mistral's detail and xAI's error string as the provider's words", () => {
    expect([
      problemOf(422, { detail: 'Unrecognized field' }),
      problemOf(400, { code: 'bad', error: 'Unknown model grok-x' }),
    ]).toEqual([
      { kind: 'other', said: 'Unrecognized field' },
      { kind: 'model', said: 'Unknown model grok-x' },
    ]);
  });

  it("reads Anthropic's refusal of a browser for some organizations as that, not as a rejected key", () => {
    const zdr = {
      type: 'error',
      error: {
        type: 'authentication_error',
        message: 'CORS requests are not allowed for this Organization because of its data retention settings.',
      },
    };
    expect(problemOf(401, zdr).kind).toBe('no-browser');
  });

  it('keeps no words when the body has none it can read', () => {
    expect(problemOf(418, '<html>teapot</html>')).toEqual({ kind: 'other', said: null });
  });

  it("caps the provider's words, so a long error page can't flood the reading page", () => {
    expect(problemOf(400, { error: 'x'.repeat(5000) }).said?.length).toBe(300);
  });
});

describe('problemWords', () => {
  const anthropic = { name: 'Anthropic', keyPage: 'https://platform.claude.com/keys/api-keys' };
  const ollama = {
    name: 'Ollama',
    keyPage: null,
    local: { start: 'Start Ollama with OLLAMA_ORIGINS=https://yuhd.com ollama serve.' },
  };

  it('says each problem in plain words, naming the provider and the model (spec §7)', () => {
    expect([
      problemWords({ kind: 'key', said: null }, anthropic, 'claude-opus-5-5'),
      problemWords({ kind: 'limit', said: null }, anthropic, 'claude-opus-5-5'),
      problemWords({ kind: 'model', said: null }, anthropic, 'claude-nope'),
      problemWords({ kind: 'too-long', said: null }, anthropic, 'claude-opus-5-5'),
      problemWords({ kind: 'unreachable', said: null }, anthropic, 'claude-opus-5-5'),
      problemWords({ kind: 'unavailable', said: null }, anthropic, 'claude-opus-5-5'),
    ]).toEqual([
      'Anthropic didn’t accept this key. Check it, or make a new one at platform.claude.com/keys/api-keys.',
      'Anthropic says this key is out of credit, or has sent too many requests. Check its balance, or wait a minute and try again.',
      'Anthropic has no model called claude-nope that this key can use. Choose another.',
      'The prompt is longer than claude-opus-5-5 takes. Choose a model that reads more.',
      'Can’t reach Anthropic. Check your connection and try again.',
      'Anthropic couldn’t answer just now. Try again in a minute.',
    ]);
  });

  it("adds the provider's own words to a problem yuhd has no name for", () => {
    expect(problemWords({ kind: 'other', said: 'Something odd.' }, anthropic, 'claude-opus-5-5')).toBe(
      'Anthropic couldn’t write this reading. It said: “Something odd.”',
    );
  });

  it("tells a local server how to start so the page can reach it, and what the browser's own rules ask", () => {
    expect(problemWords({ kind: 'unreachable', said: null }, ollama, 'llama3.3')).toBe(
      'Can’t reach Ollama. Start Ollama with OLLAMA_ORIGINS=https://yuhd.com ollama serve. Your browser may ask to let this site reach apps on this device: allow it. Safari never does.',
    );
  });

  it('says a key whose organization refuses browsers needs another key or the copy path', () => {
    expect(problemWords({ kind: 'no-browser', said: null }, anthropic, 'claude-opus-5-5')).toBe(
      'Anthropic won’t take a call from a browser for this key’s organization. Use another key, or copy the prompt instead.',
    );
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/problems.test.ts`
Expected: FAIL: "Cannot find module './problems.ts'".

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/own-key/problems.ts`:

```ts
/**
 * What went wrong, in the kinds spec §7 names: a rejected key; no credit or too many requests (one kind, since
 * providers mix them); a model the key can't use; a prompt longer than the model takes; a provider out of reach; and
 * the provider's own trouble. `no-browser` is a key whose organization the provider never lets a browser call
 * (Anthropic's, under zero data retention or HIPAA). Anything else is kept with the provider's own words.
 */
export type ProblemKind =
  'key' | 'no-browser' | 'limit' | 'model' | 'too-long' | 'unreachable' | 'unavailable' | 'other';
export type Problem = { kind: ProblemKind; said: string | null };
/** What the words need to know of the provider: a preset has it all (presets.ts). */
export type ProblemProvider = { name: string; keyPage: string | null; local?: { start: string } };

/** The most of the provider's own words a problem keeps. */
const SAID_MAX = 300;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const text = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

const saidOf = (words: string): string | null => words.trim().slice(0, SAID_MAX) || null;

/**
 * The error inside a provider's body: Anthropic's, OpenAI's and OpenRouter's `error` object, Gemini's list of one,
 * xAI's and Ollama's `error` string, Mistral's `detail`.
 */
function errorIn(body: unknown): { codes: string; status: number | null; said: string | null } {
  const outer = Array.isArray(body) ? body[0] : body;
  if (!isRecord(outer)) return { codes: '', status: null, said: null };
  const error = outer['error'];
  if (typeof error === 'string') return { codes: text(outer['code']), status: null, said: saidOf(error) };
  if (typeof outer['detail'] === 'string') return { codes: '', status: null, said: saidOf(outer['detail']) };
  if (!isRecord(error)) return { codes: '', status: null, said: null };
  const said = text(error['message']).trim();
  const code = error['code'];
  return {
    codes: [error['type'], code, error['status']].map(text).join(' '),
    // OpenRouter's errors, inside a stream too, carry the HTTP status they stand for as their code.
    status: typeof code === 'number' && code >= 400 && code < 600 ? code : null,
    said: said ? said.slice(0, SAID_MAX) : null,
  };
}

/** Words that decide the kind whatever the status: Anthropic refuses a browser for some organizations with a 401. */
const NO_BROWSER = /cors requests are not allowed/i;

/** Each kind with the statuses that mean it, and the words that mean it when the status doesn't say. */
const KINDS: readonly { kind: ProblemKind; status: (status: number) => boolean; words: RegExp }[] = [
  {
    kind: 'key',
    status: (s) => s === 401 || s === 403,
    words: /authentication|invalid_api_key|unauthenticated|permission_error|api key not valid|invalid api key/i,
  },
  {
    kind: 'limit',
    status: (s) => s === 402 || s === 429,
    words: /rate_limit|insufficient_quota|resource_exhausted|billing|credit|balance|quota|spend limit/i,
  },
  {
    kind: 'too-long',
    status: (s) => s === 413,
    words: /request_too_large|context_length|context length|prompt is too long|too many tokens/i,
  },
  {
    kind: 'model',
    status: (s) => s === 404,
    words:
      /not_found_error|model_not_found|no such model|(?:unknown|invalid) model|model .*(?:not found|does not exist)|no endpoints found/i,
  },
  { kind: 'unavailable', status: (s) => s >= 500, words: /overloaded|api_error|server_error|unavailable/i },
];

/**
 * A provider's error, from its status (null for an error inside a stream) and its body, parsed if it was JSON. The
 * status decides; when it doesn't (a 400, or a stream's error), the error's own type and words do.
 */
export function problemOf(status: number | null, body: unknown): Problem {
  const { codes, status: named, said } = errorIn(body);
  const words = `${codes} ${said ?? ''}`;
  if (NO_BROWSER.test(words)) return { kind: 'no-browser', said };
  const decided = status ?? named;
  const known =
    (decided === null ? undefined : KINDS.find((entry) => entry.status(decided))) ??
    KINDS.find((entry) => entry.words.test(words));
  return { kind: known?.kind ?? 'other', said };
}

const shown = (url: string): string => url.replace(/^https?:\/\//, '');

/** The problem in plain words for the reading page (spec §7). */
export function problemWords(problem: Problem, provider: ProblemProvider, model: string): string {
  const { name } = provider;
  switch (problem.kind) {
    case 'key':
      return provider.keyPage
        ? `${name} didn’t accept this key. Check it, or make a new one at ${shown(provider.keyPage)}.`
        : `${name} didn’t accept this key. Check it and try again.`;
    case 'no-browser':
      return `${name} won’t take a call from a browser for this key’s organization. Use another key, or copy the prompt instead.`;
    case 'limit':
      return `${name} says this key is out of credit, or has sent too many requests. Check its balance, or wait a minute and try again.`;
    case 'model':
      return `${name} has no model called ${model} that this key can use. Choose another.`;
    case 'too-long':
      return `The prompt is longer than ${model} takes. Choose a model that reads more.`;
    case 'unreachable':
      return provider.local
        ? `Can’t reach ${name}. ${provider.local.start} Your browser may ask to let this site reach apps on this device: allow it. Safari never does.`
        : `Can’t reach ${name}. Check your connection and try again.`;
    case 'unavailable':
      return `${name} couldn’t answer just now. Try again in a minute.`;
    case 'other':
      return problem.said
        ? `${name} couldn’t write this reading. It said: “${problem.said}”`
        : `${name} couldn’t write this reading. Try again, or choose another model.`;
  }
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/problems.test.ts`
Expected: PASS. (16 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/lib/reading/own-key/problems.test.ts apps/web/src/lib/reading/own-key/problems.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/own-key/problems.test.ts apps/web/src/lib/reading/own-key/problems.ts
git commit -m "feat(web): a provider's errors read as the problems spec 7 names, in plain words" -m "Each provider words its errors its own way; the status decides the kind, then the error's own type and words, so the page can say what went wrong and what to do about it." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 4: The Anthropic adapter

"Two adapters: Anthropic Messages, and OpenAI-compatible chat completions... Anthropic calls carry the header that allows a direct browser call" (spec §7), and the prompt goes "as a single user message with no system prompt" (§4). `adapter.ts` holds what both adapters share: `Turn`, `Endpoint`, `Model`, `EndReason` and `ReplyPart`, and the `Adapter` shape (a reply request, its parts, a models request, its models). The Anthropic adapter sends `anthropic-dangerous-direct-browser-access: true` and the current API version, `2026-10-21` (checked 2026-12-22; the request sends no sampling parameters, which that version refuses). It sends no `thinking`: current Claude models think by default when it is left out, and older ones would refuse it. `max_tokens` is 16,000, what the evals ran with, or less for a model that writes less (the models list says). Its parts are the `text_delta` words only (thinking, signatures and pings left out), then the end: `max_tokens` and `model_context_window_exceeded` cut short, `refusal` refused, a stream with no `message_stop` dropped, and an `error` event its problem.

**Files:**
- Create: `apps/web/src/lib/reading/own-key/adapter.ts`
- Create: `apps/web/src/lib/reading/own-key/anthropic.ts`
- Test: `apps/web/src/lib/reading/own-key/anthropic.test.ts`

**Interfaces:**
- Consumes: `problemOf` (Task 3); `SseEvent` (Task 2).
- Produces: `Turn`, `Endpoint` (`base`, `key`), `Model` (`id`, `name`, `maxOutput?`), `EndReason` ('done' | 'cut-short' | 'refused' | 'dropped' | 'stopped'), `ReplyPart`, `Adapter`, `isRecord`, `parsed` in `lib/reading/own-key/adapter.ts`; `ANTHROPIC_VERSION`, `MAX_TOKENS`, `anthropic: Adapter` in `lib/reading/own-key/anthropic.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/own-key/anthropic.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { ReplyPart } from './adapter.ts';
import { ANTHROPIC_VERSION, anthropic, MAX_TOKENS } from './anthropic.ts';
import type { SseEvent } from './sse.ts';

const endpoint = { base: 'https://api.anthropic.com/v1', key: 'sk-ant-test' };
const opus = { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', maxOutput: 128_000 };

async function* streamed(events: readonly [string, unknown][]): AsyncGenerator<SseEvent> {
  for (const [event, data] of events) yield { event, data: JSON.stringify(data) };
}

async function partsOf(events: readonly [string, unknown][]): Promise<ReplyPart[]> {
  const parts: ReplyPart[] = [];
  for await (const part of anthropic.replyParts(streamed(events))) parts.push(part);
  return parts;
}

const delta = (text: string): [string, unknown] => [
  'content_block_delta',
  { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } },
];
const stop = (reason: string): [string, unknown][] => [
  ['message_delta', { type: 'message_delta', delta: { stop_reason: reason }, usage: { output_tokens: 9 } }],
  ['message_stop', { type: 'message_stop' }],
];

describe('the Anthropic adapter', () => {
  it('asks for a streamed reply to the turns as they are, with no system prompt (spec §4)', async () => {
    const request = anthropic.replyRequest(endpoint, opus, [{ role: 'user', content: 'the prompt' }]);
    expect([request.method, request.url, await request.json()]).toEqual([
      'POST',
      'https://api.anthropic.com/v1/messages',
      {
        model: 'claude-opus-5-5',
        max_tokens: MAX_TOKENS,
        stream: true,
        messages: [{ role: 'user', content: 'the prompt' }],
      },
    ]);
  });

  it('carries the key, the API version and the header that allows a call from a browser', () => {
    const { headers } = anthropic.replyRequest(endpoint, opus, [{ role: 'user', content: 'p' }]);
    expect([
      headers.get('x-api-key'),
      headers.get('anthropic-version'),
      headers.get('anthropic-dangerous-direct-browser-access'),
      headers.get('content-type'),
    ]).toEqual(['sk-ant-test', ANTHROPIC_VERSION, 'true', 'application/json']);
  });

  it('asks a model that writes less than the usual room for only what it can write', async () => {
    const small = { id: 'claude-small', name: 'Small', maxOutput: 4096 };
    const body = await anthropic.replyRequest(endpoint, small, [{ role: 'user', content: 'p' }]).json();
    expect(body.max_tokens).toBe(4096);
  });

  it("reads the reply's words and its end, leaving out thinking and pings", async () => {
    const parts = await partsOf([
      ['message_start', { type: 'message_start', message: { id: 'msg_1' } }],
      ['content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'thinking' } }],
      [
        'content_block_delta',
        { type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: 'hm' } },
      ],
      ['ping', { type: 'ping' }],
      delta('The Moon '),
      delta('⟦jy:moon:sign:cancer⟧'),
      ...stop('end_turn'),
    ]);
    expect(parts).toEqual([
      { kind: 'text', text: 'The Moon ' },
      { kind: 'text', text: '⟦jy:moon:sign:cancer⟧' },
      { kind: 'end', reason: 'done' },
    ]);
  });

  it('tells a reply cut short by its length, and one the model refused, from one that is done', async () => {
    const reasons = ['max_tokens', 'model_context_window_exceeded', 'refusal', 'stop_sequence'];
    const ends = await Promise.all(reasons.map((reason) => partsOf(stop(reason))));
    expect(ends).toEqual([
      [{ kind: 'end', reason: 'cut-short' }],
      [{ kind: 'end', reason: 'cut-short' }],
      [{ kind: 'end', reason: 'refused' }],
      [{ kind: 'end', reason: 'done' }],
    ]);
  });

  it('reads an error inside the stream as its problem, and reads no further', async () => {
    const parts = await partsOf([
      delta('Half'),
      ['error', { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } }],
      delta('never read'),
    ]);
    expect(parts).toEqual([
      { kind: 'text', text: 'Half' },
      { kind: 'problem', problem: { kind: 'unavailable', said: 'Overloaded' } },
    ]);
  });

  it('says a stream that closed before its message_stop was dropped', async () => {
    expect(await partsOf([delta('Half a reading')])).toEqual([
      { kind: 'text', text: 'Half a reading' },
      { kind: 'end', reason: 'dropped' },
    ]);
  });

  it('asks for every model this key can use, with the same headers', () => {
    const request = anthropic.modelsRequest(endpoint);
    expect([request.method, request.url, request.headers.get('x-api-key')]).toEqual([
      'GET',
      'https://api.anthropic.com/v1/models?limit=1000',
      'sk-ant-test',
    ]);
  });

  it('reads the models with their names and how much each may write', () => {
    const body = {
      data: [
        { type: 'model', id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5', max_tokens: 128000 },
        { type: 'model', id: 'claude-haiku-4-5', display_name: 'Claude Haiku 4.5' },
        { type: 'model', display_name: 'no id' },
      ],
      has_more: false,
    };
    expect(anthropic.models(body)).toEqual([
      { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', maxOutput: 128000 },
      { id: 'claude-haiku-4-5', name: 'Claude Haiku 4.5' },
    ]);
  });

  it('reads no models from a body that is not a list of them', () => {
    expect([anthropic.models(null), anthropic.models({ data: 'x' })]).toEqual([[], []]);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/anthropic.test.ts`
Expected: FAIL: "Cannot find module './anthropic.ts'".

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/own-key/adapter.ts`:

```ts
import type { Problem } from './problems.ts';
import type { SseEvent } from './sse.ts';

/** One turn of a conversation with the model: the prompt and the visitor's follow-ups are the user's turns. */
export type Turn = { role: 'user' | 'assistant'; content: string };
/** Where a reply is asked for: the provider's API base, the key (empty for a local server that takes none). */
export type Endpoint = { base: string; key: string };
/** A model as the provider lists it; `maxOutput` is the most it may write, when the provider says. */
export type Model = { id: string; name: string; maxOutput?: number };
/**
 * How a reply ended: `cut-short` is the model's own limit reached, `refused` the provider declining to go on,
 * `dropped` a stream that closed before it said it was done, and `stopped` the visitor's Stop.
 */
export type EndReason = 'done' | 'cut-short' | 'refused' | 'dropped' | 'stopped';
/** A reply's stream, read: words of the reply, how it ended, or what went wrong. */
export type ReplyPart =
  { kind: 'text'; text: string } | { kind: 'end'; reason: EndReason } | { kind: 'problem'; problem: Problem };

/** One provider API's shape: how to ask it for a streamed reply and for its models, and how to read its answers. */
export type Adapter = {
  replyRequest(endpoint: Endpoint, model: Model, turns: readonly Turn[]): Request;
  replyParts(events: AsyncIterable<SseEvent>): AsyncGenerator<ReplyPart>;
  modelsRequest(endpoint: Endpoint): Request;
  models(body: unknown): Model[];
};

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** An event's data as JSON, or null when it isn't. */
export function parsed(data: string): unknown {
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}
```

`apps/web/src/lib/reading/own-key/anthropic.ts`:

```ts
import { type Adapter, type Endpoint, isRecord, type Model, parsed, type ReplyPart } from './adapter.ts';
import { problemOf } from './problems.ts';
import type { SseEvent } from './sse.ts';

export const ANTHROPIC_VERSION = '2026-10-21';
/** Room for a reading of about 1,800 words with its tags, and the model's thinking: what the evals ran with. */
export const MAX_TOKENS = 16_000;

function headers(endpoint: Endpoint, more: Record<string, string> = {}): Headers {
  return new Headers({
    ...more,
    'x-api-key': endpoint.key,
    'anthropic-version': ANTHROPIC_VERSION,
    // Anthropic answers a browser's call only when it carries this header (spec §7).
    'anthropic-dangerous-direct-browser-access': 'true',
  });
}

const ENDS: Readonly<Record<string, 'done' | 'cut-short' | 'refused'>> = {
  max_tokens: 'cut-short',
  model_context_window_exceeded: 'cut-short',
  refusal: 'refused',
};

async function* replyParts(events: AsyncIterable<SseEvent>): AsyncGenerator<ReplyPart> {
  let reason: 'done' | 'cut-short' | 'refused' = 'done';
  for await (const { event, data } of events) {
    const body = parsed(data);
    if (event === 'error') {
      yield { kind: 'problem', problem: problemOf(null, body) };
      return;
    }
    if (event === 'message_stop') {
      yield { kind: 'end', reason };
      return;
    }
    if (!isRecord(body) || !isRecord(body['delta'])) continue;
    const delta = body['delta'];
    if (event === 'content_block_delta' && delta['type'] === 'text_delta' && typeof delta['text'] === 'string') {
      yield { kind: 'text', text: delta['text'] };
    } else if (event === 'message_delta' && typeof delta['stop_reason'] === 'string') {
      reason = ENDS[delta['stop_reason']] ?? 'done';
    }
  }
  yield { kind: 'end', reason: 'dropped' };
}

function models(body: unknown): Model[] {
  const data = isRecord(body) && Array.isArray(body['data']) ? body['data'] : [];
  return data.flatMap((entry: unknown): Model[] => {
    if (!isRecord(entry) || typeof entry['id'] !== 'string') return [];
    const name = typeof entry['display_name'] === 'string' ? entry['display_name'] : entry['id'];
    const most = entry['max_tokens'];
    return [typeof most === 'number' ? { id: entry['id'], name, maxOutput: most } : { id: entry['id'], name }];
  });
}

/** Anthropic's Messages API (spec §7): the prompt as the one user turn, the reply streamed as server-sent events. */
export const anthropic: Adapter = {
  replyRequest: (endpoint, model, turns) =>
    new Request(`${endpoint.base}/messages`, {
      method: 'POST',
      headers: headers(endpoint, { 'content-type': 'application/json' }),
      body: JSON.stringify({
        model: model.id,
        max_tokens: Math.min(MAX_TOKENS, model.maxOutput ?? MAX_TOKENS),
        stream: true,
        messages: turns,
      }),
    }),
  replyParts,
  modelsRequest: (endpoint) => new Request(`${endpoint.base}/models?limit=1000`, { headers: headers(endpoint) }),
  models,
};
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/anthropic.test.ts`
Expected: PASS. (10 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/lib/reading/own-key/adapter.ts apps/web/src/lib/reading/own-key/anthropic.test.ts apps/web/src/lib/reading/own-key/anthropic.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/own-key/adapter.ts apps/web/src/lib/reading/own-key/anthropic.test.ts apps/web/src/lib/reading/own-key/anthropic.ts
git commit -m "feat(web): the Anthropic adapter, a streamed Messages call from the browser" -m "The prompt goes as the one user turn with no system prompt, as spec 4 says; the reply is read from its events into words and an end, and the models list into names and how much each may write." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 5: The OpenAI-compatible adapter

Every preset but Anthropic takes a streamed chat completion (spec §7). The request carries the key as a bearer token, or none for a local server, and no `max_tokens` (deprecated at OpenAI, refused by its reasoning models). A delta's words are `delta.content` when it is a string, or the text parts of Mistral's list of parts (its thinking parts left out); reasoning fields are left out. The end is the last finish reason, at `[DONE]` or when a provider closes the stream without one: `length` cut short, `content_filter` refused, DeepSeek's `insufficient_system_resource` and `aborted` and OpenRouter's `error` dropped, and neither a finish reason nor `[DONE]` dropped. A chunk with a top-level `error`, as OpenRouter sends one mid-stream, is its problem. The models list leaves out models that write no text: by Mistral's `capabilities.completion_chat`, DeepSeek's and OpenRouter's output modalities, and by name for OpenAI's and Groq's lists, which don't say.

**Files:**
- Create: `apps/web/src/lib/reading/own-key/openai.ts`
- Test: `apps/web/src/lib/reading/own-key/openai.test.ts`

**Interfaces:**
- Consumes: `Adapter`, `Endpoint`, `Model`, `ReplyPart`, `isRecord`, `parsed` (Task 4); `problemOf` (Task 3); `SseEvent` (Task 2).
- Produces: `openai: Adapter` in `lib/reading/own-key/openai.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/own-key/openai.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { ReplyPart } from './adapter.ts';
import { openai } from './openai.ts';
import type { SseEvent } from './sse.ts';

const endpoint = { base: 'https://openrouter.ai/api/v1', key: 'sk-or-test' };
const model = { id: 'openai/gpt-5.2', name: 'GPT-5.2' };

async function* streamed(data: readonly (string | object)[]): AsyncGenerator<SseEvent> {
  for (const entry of data) yield { event: 'message', data: typeof entry === 'string' ? entry : JSON.stringify(entry) };
}

async function partsOf(data: readonly (string | object)[]): Promise<ReplyPart[]> {
  const parts: ReplyPart[] = [];
  for await (const part of openai.replyParts(streamed(data))) parts.push(part);
  return parts;
}

const chunk = (content: string | null, finish: string | null = null): object => ({
  choices: [{ index: 0, delta: content === null ? {} : { content }, finish_reason: finish }],
});

describe('the OpenAI-compatible adapter', () => {
  it('asks for a streamed chat completion of the turns as they are, with the key as a bearer token', async () => {
    const request = openai.replyRequest(endpoint, model, [{ role: 'user', content: 'the prompt' }]);
    expect([request.method, request.url, request.headers.get('authorization'), await request.json()]).toEqual([
      'POST',
      'https://openrouter.ai/api/v1/chat/completions',
      'Bearer sk-or-test',
      { model: 'openai/gpt-5.2', stream: true, messages: [{ role: 'user', content: 'the prompt' }] },
    ]);
  });

  it('sends no key to a local server that takes none', () => {
    const local = { base: 'http://localhost:11434/v1', key: '' };
    const request = openai.replyRequest(local, { id: 'llama3.3', name: 'llama3.3' }, [{ role: 'user', content: 'p' }]);
    expect(request.headers.has('authorization')).toBe(false);
  });

  it("reads the reply's words and its end, leaving out reasoning, a role-only first chunk and usage", async () => {
    const parts = await partsOf([
      { choices: [{ index: 0, delta: { role: 'assistant' }, finish_reason: null }] },
      { choices: [{ index: 0, delta: { reasoning: 'thinking…' }, finish_reason: null }] },
      chunk('The Moon '),
      chunk('⟦jy:moon:sign:cancer⟧'),
      chunk(null, 'stop'),
      { choices: [], usage: { prompt_tokens: 5, completion_tokens: 2 } },
      '[DONE]',
    ]);
    expect(parts).toEqual([
      { kind: 'text', text: 'The Moon ' },
      { kind: 'text', text: '⟦jy:moon:sign:cancer⟧' },
      { kind: 'end', reason: 'done' },
    ]);
  });

  it("reads Mistral's words as its list of parts, leaving its thinking out", async () => {
    const parts = await partsOf([
      { choices: [{ index: 0, delta: { content: [{ type: 'thinking', thinking: [{ type: 'text', text: 'hm' }] }] } }] },
      { choices: [{ index: 0, delta: { content: [{ type: 'text', text: 'The Moon' }] }, finish_reason: 'stop' }] },
      '[DONE]',
    ]);
    expect(parts).toEqual([
      { kind: 'text', text: 'The Moon' },
      { kind: 'end', reason: 'done' },
    ]);
  });

  it('says a reply DeepSeek cut off on its side was dropped', async () => {
    expect(await partsOf([chunk('Half', 'insufficient_system_resource'), '[DONE]'])).toEqual([
      { kind: 'text', text: 'Half' },
      { kind: 'end', reason: 'dropped' },
    ]);
  });

  it('tells a reply cut short by its length, and one a filter stopped, from one that is done', async () => {
    const ends = await Promise.all(
      ['length', 'content_filter', 'stop'].map((reason) => partsOf([chunk(null, reason), '[DONE]'])),
    );
    expect(ends).toEqual([
      [{ kind: 'end', reason: 'cut-short' }],
      [{ kind: 'end', reason: 'refused' }],
      [{ kind: 'end', reason: 'done' }],
    ]);
  });

  it('takes a finish reason as the end when a provider closes the stream with no [DONE]', async () => {
    expect(await partsOf([chunk('All of it', 'stop')])).toEqual([
      { kind: 'text', text: 'All of it' },
      { kind: 'end', reason: 'done' },
    ]);
  });

  it('says a stream that closed with neither a finish reason nor [DONE] was dropped', async () => {
    expect(await partsOf([chunk('Half a reading')])).toEqual([
      { kind: 'text', text: 'Half a reading' },
      { kind: 'end', reason: 'dropped' },
    ]);
  });

  it('reads an error inside the stream, as OpenRouter sends one, by the status its code names', async () => {
    const parts = await partsOf([
      chunk('Half'),
      { error: { code: 429, message: 'Provider is rate limited' } },
      chunk('never'),
    ]);
    expect(parts).toEqual([
      { kind: 'text', text: 'Half' },
      { kind: 'problem', problem: { kind: 'limit', said: 'Provider is rate limited' } },
    ]);
  });

  it('asks for the models this key can use', () => {
    const request = openai.modelsRequest(endpoint);
    expect([request.method, request.url, request.headers.get('authorization')]).toEqual([
      'GET',
      'https://openrouter.ai/api/v1/models',
      'Bearer sk-or-test',
    ]);
  });

  it('reads the models with their names when the list gives them', () => {
    const body = {
      data: [
        { id: 'openai/gpt-5.2', name: 'OpenAI: GPT-5.2' },
        { id: 'llama3.3:latest', object: 'model' },
        { name: 'no id' },
      ],
    };
    expect(openai.models(body)).toEqual([
      { id: 'openai/gpt-5.2', name: 'OpenAI: GPT-5.2' },
      { id: 'llama3.3:latest', name: 'llama3.3:latest' },
    ]);
  });

  it("leaves out models a list marks as writing no text, as Mistral's, DeepSeek's and OpenRouter's lists do", () => {
    const body = {
      data: [
        { id: 'mistral-large-latest', capabilities: { completion_chat: true } },
        { id: 'mistral-ocr-latest', capabilities: { completion_chat: false } },
        { id: 'deepseek-flash', output_modalities: ['text'] },
        { id: 'openrouter/painter', architecture: { output_modalities: ['image'] } },
      ],
    };
    expect(openai.models(body).map((m) => m.id)).toEqual(['mistral-large-latest', 'deepseek-flash']);
  });

  it('leaves out models that write no text: embeddings, speech, images and moderation', () => {
    const ids = [
      'gpt-5.2',
      'text-embedding-3-large',
      'whisper-1',
      'tts-1',
      'dall-e-3',
      'gpt-image-1',
      'omni-moderation-latest',
    ];
    expect(openai.models({ data: ids.map((id) => ({ id })) }).map((m) => m.id)).toEqual(['gpt-5.2']);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/openai.test.ts`
Expected: FAIL: "Cannot find module './openai.ts'".

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/own-key/openai.ts`:

```ts
import { type Adapter, type Endpoint, isRecord, type Model, parsed, type ReplyPart } from './adapter.ts';
import { problemOf } from './problems.ts';
import type { SseEvent } from './sse.ts';

function headers(endpoint: Endpoint, more: Record<string, string> = {}): Headers {
  const headers = new Headers(more);
  if (endpoint.key) headers.set('authorization', `Bearer ${endpoint.key}`);
  return headers;
}

/** Finish reasons that aren't a reply written to its end; DeepSeek's two cut a reply off on its side. */
const ENDS: Readonly<Record<string, 'done' | 'cut-short' | 'refused' | 'dropped'>> = {
  length: 'cut-short',
  content_filter: 'refused',
  insufficient_system_resource: 'dropped',
  aborted: 'dropped',
  error: 'dropped',
};

/** A delta's words: a string, or Mistral's list of parts, whose text parts are the reply and the rest its thinking. */
function wordsOf(content: unknown): string | null {
  if (typeof content === 'string') return content === '' ? null : content;
  if (!Array.isArray(content)) return null;
  const text = content
    .map((part: unknown) =>
      isRecord(part) && part['type'] === 'text' && typeof part['text'] === 'string' ? part['text'] : '',
    )
    .join('');
  return text === '' ? null : text;
}

/** The first choice's words and finish reason in a chunk, or its error. */
function readChunk(body: unknown): { text: string | null; finish: string | null; error: unknown } {
  if (!isRecord(body)) return { text: null, finish: null, error: null };
  if (body['error'] !== undefined) return { text: null, finish: null, error: body };
  const choice = Array.isArray(body['choices']) ? body['choices'][0] : undefined;
  if (!isRecord(choice)) return { text: null, finish: null, error: null };
  const delta = isRecord(choice['delta']) ? choice['delta'] : {};
  return {
    text: wordsOf(delta['content']),
    finish: typeof choice['finish_reason'] === 'string' ? choice['finish_reason'] : null,
    error: null,
  };
}

async function* replyParts(events: AsyncIterable<SseEvent>): AsyncGenerator<ReplyPart> {
  let finish: string | null = null;
  for await (const { data } of events) {
    if (data.trim() === '[DONE]') break;
    const chunk = readChunk(parsed(data));
    if (chunk.error) {
      yield { kind: 'problem', problem: problemOf(null, chunk.error) };
      return;
    }
    if (chunk.text !== null) yield { kind: 'text', text: chunk.text };
    finish = chunk.finish ?? finish;
  }
  yield { kind: 'end', reason: finish === null ? 'dropped' : (ENDS[finish] ?? 'done') };
}

/** Models that write no text, by name, for lists that don't say (OpenAI's, Groq's). */
const NOT_CHAT = /embed|whisper|tts|dall-e|image|moderation|transcribe|realtime|speech|rerank/i;

/**
 * Whether a listed model writes text a chat completion can use: Mistral marks it in `capabilities`, DeepSeek and
 * OpenRouter in their output modalities; for the rest its name tells.
 */
function writesText(entry: Record<string, unknown>, id: string): boolean {
  const capabilities = entry['capabilities'];
  if (isRecord(capabilities) && capabilities['completion_chat'] === false) return false;
  const architecture = isRecord(entry['architecture']) ? entry['architecture'] : {};
  const outputs = entry['output_modalities'] ?? architecture['output_modalities'];
  if (Array.isArray(outputs) && !outputs.includes('text')) return false;
  return !NOT_CHAT.test(id);
}

function models(body: unknown): Model[] {
  const data = isRecord(body) && Array.isArray(body['data']) ? body['data'] : [];
  return data.flatMap((entry: unknown): Model[] => {
    if (!isRecord(entry) || typeof entry['id'] !== 'string' || !writesText(entry, entry['id'])) return [];
    return [{ id: entry['id'], name: typeof entry['name'] === 'string' ? entry['name'] : entry['id'] }];
  });
}

/**
 * The OpenAI-compatible chat completions API that every preset but Anthropic speaks (spec §7): the turns as messages,
 * the reply streamed as server-sent events, ended by `[DONE]`.
 */
export const openai: Adapter = {
  replyRequest: (endpoint, model, turns) =>
    new Request(`${endpoint.base}/chat/completions`, {
      method: 'POST',
      headers: headers(endpoint, { 'content-type': 'application/json' }),
      body: JSON.stringify({ model: model.id, stream: true, messages: turns }),
    }),
  replyParts,
  modelsRequest: (endpoint) => new Request(`${endpoint.base}/models`, { headers: headers(endpoint) }),
  models,
};
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/openai.test.ts`
Expected: PASS. (13 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/lib/reading/own-key/openai.test.ts apps/web/src/lib/reading/own-key/openai.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/own-key/openai.test.ts apps/web/src/lib/reading/own-key/openai.ts
git commit -m "feat(web): the OpenAI-compatible adapter, for every other preset" -m "OpenAI, OpenRouter, DeepSeek, Gemini, Mistral, Groq, xAI and the local servers all take a streamed chat completion; the reply is read into words and an end, mid-stream errors included, and the models list leaves out models that write no text." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 6: Asking for a reply: the stream, Stop and follow-ups

"The reading appears as it is written... 'Stop' ends it", and "each [follow-up] sends the prompt, the reading and the thread so far" (spec §7). `streamReply` is the one call every adapter goes through: the adapter's request is built before anything is sent (so a programming error surfaces, not a false "can't reach"), sent with the visitor's Stop as its signal, and the reply's parts yielded as they arrive. A fetch that fails before an answer is the provider out of reach, which is how a browser reports a CORS or policy block too; a refusal is read from its status and body; a stream that breaks partway keeps its words and ends as dropped; Stop, before the answer or during the stream, ends it as stopped. `conversation` builds the turns: the prompt alone for the reading, then for a follow-up the reading, the thread (visitor turns as the user's, reader turns as the assistant's) and the new question. `fetch` is injected, so the tests use stand-in providers.

**Files:**
- Create: `apps/web/src/lib/reading/own-key/reply.ts`
- Test: `apps/web/src/lib/reading/own-key/reply.test.ts`

**Interfaces:**
- Consumes: `Adapter`, `Endpoint`, `Model`, `ReplyPart`, `Turn`, `parsed` (Task 4); `problemOf` (Task 3); `sseEvents` (Task 2); `ThreadTurn` (`lib/reading/record.ts`).
- Produces: `Fetcher`, `ReplyOptions` (`signal?`, `fetch?`), `FollowUp` (`reading`, `thread`, `question`), `conversation(prompt, follow?): Turn[]`, `streamReply(adapter, endpoint, model, turns, options?): AsyncGenerator<ReplyPart>` in `lib/reading/own-key/reply.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/own-key/reply.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { ReplyPart } from './adapter.ts';
import { anthropic } from './anthropic.ts';
import { openai } from './openai.ts';
import { conversation, streamReply } from './reply.ts';

const endpoint = { base: 'https://api.example.test/v1', key: 'k' };
const model = { id: 'm', name: 'M' };
const turns = [{ role: 'user', content: 'the prompt' }] as const;

/** A stream of these server-sent-event lines that, like a real fetch's body, errors when its signal aborts. */
function sseBody(lines: readonly string[], signal?: AbortSignal, holdOpen = false): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const line of lines) controller.enqueue(encoder.encode(`${line}\n\n`));
      if (!holdOpen) controller.close();
      signal?.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')));
    },
  });
}

async function partsOf(stream: AsyncIterable<ReplyPart>): Promise<ReplyPart[]> {
  const parts: ReplyPart[] = [];
  for await (const part of stream) parts.push(part);
  return parts;
}

describe('streamReply', () => {
  it("streams a reply's words and its end, sending the adapter's request with the signal", async () => {
    // #given a provider that streams two chunks
    const sent: Request[] = [];
    const fetcher = async (request: Request): Promise<Response> => {
      sent.push(request);
      return new Response(
        sseBody([
          'data: {"choices":[{"delta":{"content":"Hi"}}]}',
          'data: {"choices":[{"delta":{"content":" there"},"finish_reason":"stop"}]}',
          'data: [DONE]',
        ]),
      );
    };
    // #when a reply is asked for
    const parts = await partsOf(streamReply(openai, endpoint, model, turns, { fetch: fetcher }));
    // #then its words arrive in order, then its end, from one POST to the chat endpoint
    expect([parts, sent.map((r) => `${r.method} ${r.url}`)]).toEqual([
      [
        { kind: 'text', text: 'Hi' },
        { kind: 'text', text: ' there' },
        { kind: 'end', reason: 'done' },
      ],
      ['POST https://api.example.test/v1/chat/completions'],
    ]);
  });

  it("reads a refused request's status and body as its problem", async () => {
    const fetcher = async (): Promise<Response> =>
      Response.json(
        { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
        { status: 401 },
      );
    expect(await partsOf(streamReply(anthropic, endpoint, model, turns, { fetch: fetcher }))).toEqual([
      { kind: 'problem', problem: { kind: 'key', said: 'invalid x-api-key' } },
    ]);
  });

  it('reads a refusal whose body is not JSON by its status alone', async () => {
    const fetcher = async (): Promise<Response> => new Response('<html>busy</html>', { status: 503 });
    expect(await partsOf(streamReply(openai, endpoint, model, turns, { fetch: fetcher }))).toEqual([
      { kind: 'problem', problem: { kind: 'unavailable', said: null } },
    ]);
  });

  it('says a provider the browser could not reach is out of reach, as a blocked or failed fetch is', async () => {
    const fetcher = async (): Promise<Response> => {
      throw new TypeError('Failed to fetch');
    };
    expect(await partsOf(streamReply(openai, endpoint, model, turns, { fetch: fetcher }))).toEqual([
      { kind: 'problem', problem: { kind: 'unreachable', said: null } },
    ]);
  });

  it('ends a reply the visitor stopped as stopped, keeping the words that came before it', async () => {
    // #given a provider that sends a word, then keeps the stream open
    const stop = new AbortController();
    const fetcher = async (_request: Request, init?: RequestInit): Promise<Response> =>
      new Response(sseBody(['data: {"choices":[{"delta":{"content":"Half"}}]}'], init?.signal ?? undefined, true));
    // #when the visitor presses Stop after the first word
    const parts: ReplyPart[] = [];
    for await (const part of streamReply(openai, endpoint, model, turns, { fetch: fetcher, signal: stop.signal })) {
      parts.push(part);
      if (part.kind === 'text') stop.abort();
    }
    // #then the word is kept and the reply ends as stopped
    expect(parts).toEqual([
      { kind: 'text', text: 'Half' },
      { kind: 'end', reason: 'stopped' },
    ]);
  });

  it('ends as stopped when Stop comes before the provider answers', async () => {
    const stop = new AbortController();
    stop.abort();
    const fetcher = async (): Promise<Response> => {
      throw new DOMException('aborted', 'AbortError');
    };
    const options = { fetch: fetcher, signal: stop.signal };
    expect(await partsOf(streamReply(openai, endpoint, model, turns, options))).toEqual([
      { kind: 'end', reason: 'stopped' },
    ]);
  });

  it('says a stream that broke partway was dropped, keeping what came before', async () => {
    // #given a stream that errors after one word, as a lost connection does
    let pulls = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        if (pulls === 1)
          controller.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"Half"}}]}\n\n'));
        else controller.error(new TypeError('network error'));
      },
    });
    const fetcher = async (): Promise<Response> => new Response(body);
    expect(await partsOf(streamReply(openai, endpoint, model, turns, { fetch: fetcher }))).toEqual([
      { kind: 'text', text: 'Half' },
      { kind: 'end', reason: 'dropped' },
    ]);
  });
});

describe('conversation', () => {
  it('sends the prompt, the reading and the thread so far, then the new question (spec §7)', () => {
    const thread = [
      { role: 'visitor', text: 'What about Saturn?', at: '2026-12-22T10:00:00Z' },
      { role: 'reader', text: 'Saturn ⟦jy:saturn:sign:aquarius⟧ …', at: '2026-12-22T10:00:09Z' },
    ] as const;
    expect(conversation('the prompt', { reading: 'the reading', thread, question: 'And the Moon?' })).toEqual([
      { role: 'user', content: 'the prompt' },
      { role: 'assistant', content: 'the reading' },
      { role: 'user', content: 'What about Saturn?' },
      { role: 'assistant', content: 'Saturn ⟦jy:saturn:sign:aquarius⟧ …' },
      { role: 'user', content: 'And the Moon?' },
    ]);
  });

  it('is the prompt alone for the reading itself', () => {
    expect(conversation('the prompt')).toEqual([{ role: 'user', content: 'the prompt' }]);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/reply.test.ts`
Expected: FAIL: "Cannot find module './reply.ts'".

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/own-key/reply.ts`:

```ts
import type { ThreadTurn } from '../record.ts';
import { type Adapter, type Endpoint, type Model, parsed, type ReplyPart, type Turn } from './adapter.ts';
import { problemOf } from './problems.ts';
import { sseEvents } from './sse.ts';

export type Fetcher = (request: Request, init?: RequestInit) => Promise<Response>;
export type ReplyOptions = { signal?: AbortSignal; fetch?: Fetcher };
/** A follow-up: the reading it follows, the thread so far, and the visitor's new question. */
export type FollowUp = { reading: string; thread: readonly ThreadTurn[]; question: string };

/**
 * What a reply is asked with: the prompt as the one user turn (spec §4), and for a follow-up the reading, the thread
 * so far and the new question after it (spec §7).
 */
export function conversation(prompt: string, follow?: FollowUp): Turn[] {
  if (!follow) return [{ role: 'user', content: prompt }];
  return [
    { role: 'user', content: prompt },
    { role: 'assistant', content: follow.reading },
    ...follow.thread.map(
      (turn): Turn => ({ role: turn.role === 'visitor' ? 'user' : 'assistant', content: turn.text }),
    ),
    { role: 'user', content: follow.question },
  ];
}

async function errorBody(response: Response): Promise<unknown> {
  try {
    return parsed(await response.text());
  } catch {
    // A body that can't be read leaves the status to say what went wrong.
    return null;
  }
}

/**
 * Asks the provider for a reply and streams its parts as they arrive (spec §7). A fetch that fails before an answer
 * is the provider out of reach, as the browser reports a blocked connection; a refusal is read from its status and
 * body; a stream that breaks partway keeps its words and ends as dropped; the visitor's Stop, through `signal`, ends
 * it as stopped.
 */
export async function* streamReply(
  adapter: Adapter,
  endpoint: Endpoint,
  model: Model,
  turns: readonly Turn[],
  options: ReplyOptions = {},
): AsyncGenerator<ReplyPart> {
  const { signal } = options;
  const fetcher = options.fetch ?? ((request: Request, init?: RequestInit) => fetch(request, init));
  const request = adapter.replyRequest(endpoint, model, turns);
  let response: Response;
  try {
    response = await fetcher(request, signal ? { signal } : {});
  } catch {
    yield signal?.aborted
      ? { kind: 'end', reason: 'stopped' }
      : { kind: 'problem', problem: { kind: 'unreachable', said: null } };
    return;
  }
  if (!response.ok) {
    yield { kind: 'problem', problem: problemOf(response.status, await errorBody(response)) };
    return;
  }
  if (!response.body) {
    yield { kind: 'end', reason: 'dropped' };
    return;
  }
  try {
    for await (const part of adapter.replyParts(sseEvents(response.body))) yield part;
  } catch {
    yield { kind: 'end', reason: signal?.aborted ? 'stopped' : 'dropped' };
  }
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/reply.test.ts`
Expected: PASS. (9 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/lib/reading/own-key/reply.test.ts apps/web/src/lib/reading/own-key/reply.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/own-key/reply.test.ts apps/web/src/lib/reading/own-key/reply.ts
git commit -m "feat(web): ask a provider for a reply and stream it, follow-ups included" -m "One call for every adapter: the request goes out with the visitor's Stop as its signal, a refusal is read from its status and body, a provider out of reach says so, and a stream that breaks keeps its words. A follow-up sends the prompt, the reading and the thread so far, as spec 7 says." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 7: The presets, and connect-src built from them

"Presets live in one repo file: name, origin, adapter, the provider's key page, models endpoint, and recommended models"; "`connect-src` is built from the preset file by `security-headers.ts`, so the policy and the presets cannot drift. Adding a provider means a pull request; arbitrary endpoints are not allowed" (spec §7). Each preset's `base` gives its origin and its endpoints (replies under `/messages` or `/chat/completions`, models at `/models`). The values were checked on 2026-12-22 against each provider's documents and a real browser's preflight from another origin: all eight hosted providers answer a browser's call (Anthropic only with its opt-in header). Mistral's chat is its own `/v1` endpoint, whose OpenAI-shaped stream differs only in its thinking parts, which Task 5 reads; its `/openai/v1` preview has no models list a browser can read. xAI's documents now use `api.grok.com`. The recommended Anthropic models are the two the prompt's evals approved. The local servers use `localhost` only, so the policy lists no `127.0.0.1` (CSP matches hosts literally). An e2e test on the built site proves a provider outside the presets is blocked, with a stand-in preset let through as its control. The `_headers` line stays well under its 2,000-character cap (520 characters today, 248 added).

**Files:**
- Create: `apps/web/src/lib/reading/own-key/presets.ts`
- Modify: `apps/web/src/lib/security-headers.ts`
- Test: `apps/web/e2e/csp.spec.ts`, `apps/web/src/lib/reading/own-key/presets.test.ts`, `apps/web/src/lib/security-headers.test.ts`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: `Preset` (`id`, `name`, `adapter`, `base`, `keyPage`, `recommended`, `local?`), `PRESETS`, `presetOrigins(): string[]`, `presetById(id)` in `lib/reading/own-key/presets.ts`; `contentSecurityPolicy` whose `connect-src` adds `presetOrigins()`.

- [ ] **Step 1: Write the failing tests**

`apps/web/e2e/csp.spec.ts` (apply this change):

```diff
diff --git a/apps/web/e2e/csp.spec.ts b/apps/web/e2e/csp.spec.ts
index 8a4d4b4..7578e3a 100644
--- a/apps/web/e2e/csp.spec.ts
+++ b/apps/web/e2e/csp.spec.ts
@@ -39,3 +39,27 @@ cspTest('the CSP watch catches a violation inside a worker', async ({ page, cont
   // #then the watch has seen the worker's violation, which the page itself never made
   await expect.poll(() => sawProbe(cspViolations)).toBe(true);
 });
+
+cspTest('the site reaches the providers in its presets and no others (3b spec §7)', async ({ page, cspViolations }) => {
+  // #given the reading page under the real headers, and a preset provider answered by a stand-in
+  await page.route('https://api.anthropic.com/**', (route) =>
+    route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, json: { data: [] } }),
+  );
+  await page.goto('/reading');
+  // #when the page connects to the preset, then to a provider outside the presets
+  const reach = (url: string): Promise<string> =>
+    page.evaluate(
+      (to) =>
+        fetch(to).then(
+          (response) => `answered ${response.status}`,
+          () => 'blocked',
+        ),
+      url,
+    );
+  const preset = await reach('https://api.anthropic.com/v1/models');
+  const outside = await reach(BLOCKED);
+  // #then the preset answers, and the other is blocked by the policy: the watch saw it, and nothing else
+  expect([preset, outside]).toEqual(['answered 200', 'blocked']);
+  await expect.poll(() => sawProbe(cspViolations)).toBe(true);
+  expect(cspViolations.every((violation) => violation.includes('csp-probe.invalid'))).toBe(true);
+});
```

`apps/web/src/lib/reading/own-key/presets.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PRESETS, presetById, presetOrigins } from './presets.ts';

describe('the provider presets', () => {
  it('are the eight hosted providers and the two local servers spec 7 names, in that order', () => {
    expect(PRESETS.map((preset) => preset.id)).toEqual([
      'anthropic',
      'openai',
      'openrouter',
      'deepseek',
      'gemini',
      'mistral',
      'groq',
      'xai',
      'ollama',
      'lmstudio',
    ]);
  });

  it('speak Anthropic Messages for Anthropic, and chat completions for every other', () => {
    const adapters = PRESETS.map((preset) => `${preset.id}:${preset.adapter}`);
    expect(adapters.filter((entry) => entry.endsWith(':anthropic'))).toEqual(['anthropic:anthropic']);
  });

  it("reach hosted providers over HTTPS, each with its key page, and local servers on this machine's ports", () => {
    const hosted = PRESETS.filter((preset) => !preset.local);
    const local = PRESETS.filter((preset) => preset.local);
    expect([
      hosted.every((preset) => preset.base.startsWith('https://') && preset.keyPage?.startsWith('https://')),
      local.map((preset) => preset.base),
      local.every((preset) => preset.keyPage === null && preset.local?.start !== ''),
    ]).toEqual([true, ['http://localhost:11434/v1', 'http://localhost:1234/v1'], true]);
  });

  it('recommend at least one model each, but the local servers, whose models are whatever the visitor loaded', () => {
    expect(PRESETS.filter((preset) => !preset.local && preset.recommended.length === 0).map((p) => p.id)).toEqual([]);
  });

  it('give the origins the site may connect to, each once, for the Content Security Policy', () => {
    expect(presetOrigins()).toEqual([
      'https://api.anthropic.com',
      'https://api.openai.com',
      'https://openrouter.ai',
      'https://api.deepseek.com',
      'https://generativelanguage.googleapis.com',
      'https://api.mistral.ai',
      'https://api.groq.com',
      'https://api.grok.com',
      'http://localhost:11434',
      'http://localhost:1234',
    ]);
  });

  it('find a preset by its id, and none for an id not in the file', () => {
    expect([presetById('groq')?.name, presetById('elsewhere')]).toEqual(['Groq', undefined]);
  });
});
```

`apps/web/src/lib/security-headers.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/security-headers.test.ts b/apps/web/src/lib/security-headers.test.ts
index 7f7abe1..aa2f880 100644
--- a/apps/web/src/lib/security-headers.test.ts
+++ b/apps/web/src/lib/security-headers.test.ts
@@ -1,17 +1,25 @@
 import { describe, expect, it } from 'vitest';
+import { presetOrigins } from './reading/own-key/presets.ts';
 import { ANALYTICS_ORIGIN, contentSecurityPolicy, SECURITY_HEADERS } from './security-headers.ts';
 
 describe('content security policy', () => {
   it('allows the engine, Umami and nothing inline by default', () => {
     const csp = contentSecurityPolicy();
     expect(csp).toContain(`script-src 'self' 'wasm-unsafe-eval' ${ANALYTICS_ORIGIN}`);
-    expect(csp).toContain(`connect-src 'self' ${ANALYTICS_ORIGIN}`);
+    expect(csp).toContain(`connect-src 'self' ${ANALYTICS_ORIGIN} `);
     expect(csp).toContain("worker-src 'self'");
     expect(csp).toContain("style-src 'self'");
     expect(csp).toContain("frame-ancestors 'none'");
     expect(csp).not.toContain('unsafe-inline');
   });
 
+  it('connects to the providers in the presets file and nowhere else beyond itself and Umami (spec §7)', () => {
+    const connect = contentSecurityPolicy()
+      .split('; ')
+      .find((rule) => rule.startsWith('connect-src '));
+    expect(connect?.split(' ').slice(1)).toEqual(["'self'", ANALYTICS_ORIGIN, ...presetOrigins()]);
+  });
+
   it('quotes inline hashes into script-src and style-src', () => {
     const csp = contentSecurityPolicy({ scripts: ['sha256-abc='], styles: ['sha256-def='] });
     expect(csp).toContain(`script-src 'self' 'wasm-unsafe-eval' ${ANALYTICS_ORIGIN} 'sha256-abc='`);
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/presets.test.ts src/lib/security-headers.test.ts scripts/ worker/`
Expected: FAIL: "Cannot find module './presets.ts'" and the new connect-src test.

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/own-key/presets.ts`:

```ts
/**
 * The providers the own-key path can reach (spec §7), in one file: the page's choices, and the origins the site's
 * Content Security Policy lets it connect to, so the two can't drift apart. Adding a provider is a change to this file.
 * Checked against each provider's documentation and a browser's preflight on 2026-12-22: every hosted one answers a
 * call from a browser. Recommended models come first in the provider's own list; one the list lacks is skipped.
 */
export type Preset = {
  id: string;
  name: string;
  /** The API's shape: Anthropic Messages, or OpenAI-compatible chat completions. */
  adapter: 'anthropic' | 'openai';
  /** The API's base: replies are asked for at `/messages` or `/chat/completions` under it, models at `/models`. */
  base: string;
  /** Where the visitor makes a key; null for a local server, which takes none. */
  keyPage: string | null;
  recommended: readonly string[];
  /** A server on the visitor's own machine, and how to start one the page can reach. */
  local?: { start: string };
};

export const PRESETS: readonly Preset[] = [
  {
    id: 'anthropic',
    name: 'Anthropic',
    adapter: 'anthropic',
    base: 'https://api.anthropic.com/v1',
    keyPage: 'https://platform.claude.com/keys/api-keys',
    // The two models the prompt's evals approved (spec §8.1).
    recommended: ['claude-opus-5-5', 'claude-sonnet-5-5'],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    adapter: 'openai',
    base: 'https://api.openai.com/v1',
    keyPage: 'https://platform.openai.com/api-keys',
    recommended: ['gpt-6.3-astra', 'gpt-6.2-sol'],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    adapter: 'openai',
    base: 'https://openrouter.ai/api/v1',
    keyPage: 'https://openrouter.ai/keys',
    recommended: ['anthropic/claude-opus-5.5', 'anthropic/claude-sonnet-5.5', 'openai/gpt-6.2-sol'],
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    adapter: 'openai',
    base: 'https://api.deepseek.com',
    keyPage: 'https://platform.deepseek.com/api_keys',
    recommended: ['deepseek-v4-pro', 'deepseek-flash'],
  },
  {
    id: 'gemini',
    name: 'Gemini',
    adapter: 'openai',
    base: 'https://generativelanguage.googleapis.com/v1beta/openai',
    keyPage: 'https://aistudio.google.com/apikey',
    recommended: ['gemini-helium', 'gemini-4-neon'],
  },
  {
    id: 'mistral',
    name: 'Mistral',
    adapter: 'openai',
    base: 'https://api.mistral.ai/v1',
    keyPage: 'https://console.mistral.ai/api-keys',
    recommended: ['mistral-large-latest', 'mistral-small-latest'],
  },
  {
    id: 'groq',
    name: 'Groq',
    adapter: 'openai',
    base: 'https://api.groq.com/openai/v1',
    keyPage: 'https://console.groq.com/keys',
    recommended: ['openai/gpt-oss-120b'],
  },
  {
    id: 'xai',
    name: 'xAI',
    adapter: 'openai',
    base: 'https://api.grok.com/v1',
    keyPage: 'https://console.x.ai/team/default/api-keys',
    recommended: ['grok-4.7'],
  },
  {
    id: 'ollama',
    name: 'Ollama',
    adapter: 'openai',
    base: 'http://localhost:11434/v1',
    keyPage: null,
    recommended: [],
    local: { start: 'Start Ollama with OLLAMA_ORIGINS=https://yuhd.com set, then try again.' },
  },
  {
    id: 'lmstudio',
    name: 'LM Studio',
    adapter: 'openai',
    base: 'http://localhost:1234/v1',
    keyPage: null,
    recommended: [],
    local: { start: 'Turn on Enable CORS in LM Studio’s server settings and start its server, then try again.' },
  },
];

/** Every origin the presets reach, each once: all the site may connect to beyond itself and its analytics. */
export function presetOrigins(): string[] {
  return [...new Set(PRESETS.map((preset) => new URL(preset.base).origin))];
}

export function presetById(id: string): Preset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}
```

`apps/web/src/lib/security-headers.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/security-headers.ts b/apps/web/src/lib/security-headers.ts
index f607b97..3873c18 100644
--- a/apps/web/src/lib/security-headers.ts
+++ b/apps/web/src/lib/security-headers.ts
@@ -1,16 +1,22 @@
+import { presetOrigins } from './reading/own-key/presets.ts';
+
 export const ANALYTICS_ORIGIN = 'https://analytics.walktalkmeditate.org';
 export const UMAMI_WEBSITE_ID = 'eb1b5920-d138-4b0a-b110-8b5ab11bc090';
 
 export type InlineHashes = { scripts: readonly string[]; styles: readonly string[] };
 
-/** The site's one Content Security Policy (spec section 7.2), with the build's inline hashes when there are any. */
+/**
+ * The site's one Content Security Policy (spec section 7.2), with the build's inline hashes when there are any. The
+ * page may connect to itself, Umami, and the own-key providers' origins, built from the presets file so the two can't
+ * drift apart (3b spec §7).
+ */
 export function contentSecurityPolicy(inline: InlineHashes = { scripts: [], styles: [] }): string {
   const quoted = (hashes: readonly string[]): string => hashes.map((hash) => ` '${hash}'`).join('');
   return [
     "default-src 'self'",
     `script-src 'self' 'wasm-unsafe-eval' ${ANALYTICS_ORIGIN}${quoted(inline.scripts)}`,
     "worker-src 'self'",
-    `connect-src 'self' ${ANALYTICS_ORIGIN}`,
+    ['connect-src', "'self'", ANALYTICS_ORIGIN, ...presetOrigins()].join(' '),
     "img-src 'self' data:",
     `style-src 'self'${quoted(inline.styles)}`,
     "font-src 'self'",
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/presets.test.ts src/lib/security-headers.test.ts scripts/ worker/`
Expected: PASS (230 tests in this run: the presets, the policy, and the headers script and Worker that use it)

- [ ] **Step 5: Run the e2e test on the built site**

```bash
cd apps/web && pnpm build && pnpm exec playwright test e2e/csp.spec.ts
```

Expected: 9 passed (the two CSP watch tests and the new one, on each of the three projects). If the new test fails with violations that mention `api.anthropic.com`, read them: each violation message quotes the whole policy, which names every preset, so the test asks that every violation is the probe's.

- [ ] **Step 6: Format, check and commit**

```bash
for f in apps/web/e2e/csp.spec.ts apps/web/src/lib/reading/own-key/presets.test.ts apps/web/src/lib/reading/own-key/presets.ts apps/web/src/lib/security-headers.test.ts apps/web/src/lib/security-headers.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/e2e/csp.spec.ts apps/web/src/lib/reading/own-key/presets.test.ts apps/web/src/lib/reading/own-key/presets.ts apps/web/src/lib/security-headers.test.ts apps/web/src/lib/security-headers.ts
git commit -m "feat(web): the provider presets, and connect-src built from them" -m "One file holds the eight hosted providers and the two local servers spec 7 names: each one's API shape, base, key page and recommended models. The Content Security Policy lets the page connect to their origins and no others, built from the same file so the two can't drift; an e2e test proves a provider outside the presets is blocked while a preset is let through." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 8: The models a key can use

"Models are listed from the provider once a key is entered, with the recommended ones first" (spec §7). `listModels` asks the preset's adapter for the list with the visitor's key; a list the provider refuses names the problem then, so a wrong key is caught before a reading is asked for. `inOrder` puts the recommended models first, in their order, then the rest by name; a recommended model the provider no longer lists is skipped, so a stale ID in the presets file can't break the picker, and one Gemini lists under a `models/` path is still found. `adapterFor` and `endpointFor` turn a preset into what Task 6's `streamReply` takes.

**Files:**
- Create: `apps/web/src/lib/reading/own-key/models.ts`
- Test: `apps/web/src/lib/reading/own-key/models.test.ts`

**Interfaces:**
- Consumes: `Adapter`, `Endpoint`, `Model` (Task 4); `anthropic` (Task 4); `openai` (Task 5); `Preset` (Task 7); `Problem`, `problemOf` (Task 3); `Fetcher` (Task 6).
- Produces: `ListedModels`, `adapterFor(preset): Adapter`, `endpointFor(preset, key): Endpoint`, `inOrder(models, recommended): Model[]`, `listModels(preset, key, { fetch? }): Promise<ListedModels>` in `lib/reading/own-key/models.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/own-key/models.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { adapterFor, endpointFor, inOrder, listModels } from './models.ts';
import { presetById } from './presets.ts';

const model = (id: string, name = id) => ({ id, name });

describe('inOrder', () => {
  it('puts the recommended models first, in their order, then the rest by name', () => {
    const listed = [
      model('b-model', 'Beta'),
      model('z-model', 'Zeta'),
      model('rec-2'),
      model('a-model', 'Alpha'),
      model('rec-1'),
    ];
    expect(inOrder(listed, ['rec-1', 'rec-2']).map((m) => m.id)).toEqual([
      'rec-1',
      'rec-2',
      'a-model',
      'b-model',
      'z-model',
    ]);
  });

  it("finds a recommended model that the provider lists under a models/ path, as Gemini's list may", () => {
    expect(inOrder([model('models/gemma'), model('models/gemini-helium')], ['gemini-helium'])[0]?.id).toBe(
      'models/gemini-helium',
    );
  });

  it('skips a recommended model the provider no longer lists', () => {
    expect(inOrder([model('only')], ['gone']).map((m) => m.id)).toEqual(['only']);
  });
});

describe('adapterFor and endpointFor', () => {
  it("speak each preset's API at its base, with the visitor's key", () => {
    const anthropic = presetById('anthropic');
    const groq = presetById('groq');
    if (!anthropic || !groq) throw new Error('the presets lost Anthropic or Groq');
    expect([
      adapterFor(anthropic).replyRequest(endpointFor(anthropic, 'k'), model('m'), []).url,
      adapterFor(groq).replyRequest(endpointFor(groq, 'k'), model('m'), []).url,
      endpointFor(groq, 'k'),
    ]).toEqual([
      'https://api.anthropic.com/v1/messages',
      'https://api.groq.com/openai/v1/chat/completions',
      { base: 'https://api.groq.com/openai/v1', key: 'k' },
    ]);
  });
});

describe('listModels', () => {
  const anthropic = presetById('anthropic');
  if (!anthropic) throw new Error('the presets lost Anthropic');

  it('lists the models this key can use, the recommended first (spec §7)', async () => {
    const sent: Request[] = [];
    const fetcher = async (request: Request): Promise<Response> => {
      sent.push(request);
      return Response.json({
        data: [
          { type: 'model', id: 'claude-haiku-5-5', display_name: 'Claude Haiku 5.5' },
          { type: 'model', id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5', max_tokens: 128000 },
        ],
      });
    };
    const listed = await listModels(anthropic, 'sk-ant', { fetch: fetcher });
    expect([listed, sent[0]?.headers.get('x-api-key')]).toEqual([
      {
        ok: true,
        models: [
          { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', maxOutput: 128000 },
          { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5' },
        ],
      },
      'sk-ant',
    ]);
  });

  it('reads a refused list as the problem, so a wrong key is caught before a reading is asked for', async () => {
    const fetcher = async (): Promise<Response> =>
      Response.json(
        { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
        { status: 401 },
      );
    expect(await listModels(anthropic, 'wrong', { fetch: fetcher })).toEqual({
      ok: false,
      problem: { kind: 'key', said: 'invalid x-api-key' },
    });
  });

  it('says the provider is out of reach when the list never arrives', async () => {
    const fetcher = async (): Promise<Response> => {
      throw new TypeError('Failed to fetch');
    };
    expect(await listModels(anthropic, 'k', { fetch: fetcher })).toEqual({
      ok: false,
      problem: { kind: 'unreachable', said: null },
    });
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/models.test.ts`
Expected: FAIL: "Cannot find module './models.ts'".

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/own-key/models.ts`:

```ts
import type { Adapter, Endpoint, Model } from './adapter.ts';
import { anthropic } from './anthropic.ts';
import { openai } from './openai.ts';
import type { Preset } from './presets.ts';
import { type Problem, problemOf } from './problems.ts';
import type { Fetcher } from './reply.ts';

export type ListedModels = { ok: true; models: Model[] } | { ok: false; problem: Problem };

export function adapterFor(preset: Preset): Adapter {
  return preset.adapter === 'anthropic' ? anthropic : openai;
}

export function endpointFor(preset: Preset, key: string): Endpoint {
  return { base: preset.base, key };
}

/** Gemini's list may name a model under a `models/` path its documents leave off. */
const bare = (id: string): string => id.replace(/^models\//, '');

/** The recommended models first, in their order, then the rest by name; a recommended one the list lacks is skipped. */
export function inOrder(models: readonly Model[], recommended: readonly string[]): Model[] {
  const rank = (model: Model): number => {
    const at = recommended.indexOf(bare(model.id));
    return at === -1 ? recommended.length : at;
  };
  return [...models].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/**
 * The models this key can use, listed by the provider once a key is entered, the recommended first (spec §7). A list
 * the provider refuses is the reason a reading would fail too, so a wrong key is caught here.
 */
export async function listModels(
  preset: Preset,
  key: string,
  { fetch: fetcher = (request) => fetch(request) }: { fetch?: Fetcher } = {},
): Promise<ListedModels> {
  const adapter = adapterFor(preset);
  let response: Response;
  try {
    response = await fetcher(adapter.modelsRequest(endpointFor(preset, key)));
  } catch {
    return { ok: false, problem: { kind: 'unreachable', said: null } };
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) return { ok: false, problem: problemOf(response.status, body) };
  return { ok: true, models: inOrder(adapter.models(body), preset.recommended) };
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/models.test.ts`
Expected: PASS. (7 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/lib/reading/own-key/models.test.ts apps/web/src/lib/reading/own-key/models.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/own-key/models.test.ts apps/web/src/lib/reading/own-key/models.ts
git commit -m "feat(web): the models a key can use, listed by the provider, the recommended first" -m "Spec 7: once a key is entered the provider lists its models, ordered with the presets' recommended ones first and the rest by name; one the provider no longer lists is skipped. A list the provider refuses names the problem before a reading is asked for." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 9: Keys: held, or remembered on this device

Keys are "held in memory by default; 'Remember on this device' is opt-in and stores the key in `localStorage`...; 'Forget everything' clears them" (spec §7). `KeyRing` holds keys by preset for the visit, and for a preset the visitor chose to remember, keeps them in one `localStorage` entry, `yuhd.keys.v1`, which `forgetEverything` already clears with the rest of `localStorage`; plan 2b wires `forgetAll` to the `forgotten` broadcast, so an open tab drops its held keys too. Unticking Remember holds the key for the visit and takes it off the device. A blocked or full storage still holds the key for the visit and says it couldn't keep it. `cleanKey` trims a pasted key and refuses one with a space or a letter no key has (a typographic quote from a document, a key cut in two): a browser can only send visible ASCII in a header, and would otherwise fail before the request left, which would read as "can't reach".

**Files:**
- Create: `apps/web/src/lib/reading/own-key/keys.ts`
- Test: `apps/web/src/lib/reading/own-key/keys.test.ts`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: `KEYS_ITEM`, `CleanKey`, `cleanKey(text): CleanKey`, `KeyRing` (`key`, `isRemembered`, `hold`, `remember`, `forget`, `forgetAll`) in `lib/reading/own-key/keys.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/own-key/keys.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { cleanKey, KEYS_ITEM, KeyRing } from './keys.ts';

/** localStorage's surface, kept in a map. */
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

describe('cleanKey', () => {
  it('takes a pasted key without the spaces and line breaks around it', () => {
    expect(cleanKey('  sk-ant-api03-abc_DEF-123\n')).toEqual({ ok: true, key: 'sk-ant-api03-abc_DEF-123' });
  });

  it("refuses a key with a space or a letter no key has, which the browser couldn't send", () => {
    // #given a key cut in two, and one pasted with typographic quotes from a document
    const refused = { ok: false, problem: 'That doesn’t look like a key. Copy it again from the provider’s page.' };
    expect([cleanKey('sk-ant api03'), cleanKey('“sk-ant-api03”'), cleanKey('')]).toEqual([refused, refused, refused]);
  });
});

describe('KeyRing', () => {
  it('holds a key for this visit only, keeping nothing on the device', () => {
    const storage = memoryStorage();
    const ring = new KeyRing(storage);
    ring.hold('anthropic', 'sk-1');
    expect([ring.key('anthropic'), ring.isRemembered('anthropic'), storage.length]).toEqual(['sk-1', false, 0]);
  });

  it('remembers a key on this device when asked, so a later visit has it', () => {
    const storage = memoryStorage();
    new KeyRing(storage).remember('openrouter', 'sk-or-1');
    const later = new KeyRing(storage);
    expect([later.key('openrouter'), later.isRemembered('openrouter')]).toEqual(['sk-or-1', true]);
  });

  it('forgets one provider’s key from the visit and the device, and keeps the others', () => {
    const storage = memoryStorage();
    const ring = new KeyRing(storage);
    ring.remember('openrouter', 'sk-or-1');
    ring.remember('anthropic', 'sk-ant-1');
    ring.forget('openrouter');
    expect([
      ring.key('openrouter'),
      new KeyRing(storage).key('openrouter'),
      new KeyRing(storage).key('anthropic'),
    ]).toEqual([undefined, undefined, 'sk-ant-1']);
  });

  it('holds a remembered key only in memory once the visitor unticks Remember', () => {
    const storage = memoryStorage();
    const ring = new KeyRing(storage);
    ring.remember('anthropic', 'sk-1');
    ring.hold('anthropic', 'sk-1');
    expect([ring.key('anthropic'), ring.isRemembered('anthropic'), new KeyRing(storage).key('anthropic')]).toEqual([
      'sk-1',
      false,
      undefined,
    ]);
  });

  it('forgets every key, held and remembered, as Forget everything does', () => {
    const storage = memoryStorage();
    const ring = new KeyRing(storage);
    ring.hold('anthropic', 'sk-1');
    ring.remember('openrouter', 'sk-or-1');
    ring.forgetAll();
    expect([ring.key('anthropic'), ring.key('openrouter'), storage.getItem(KEYS_ITEM)]).toEqual([
      undefined,
      undefined,
      null,
    ]);
  });

  it('has no remembered keys once the device storage is cleared, as Forget everything clears it', () => {
    const storage = memoryStorage();
    new KeyRing(storage).remember('anthropic', 'sk-1');
    storage.clear();
    expect(new KeyRing(storage).key('anthropic')).toBeUndefined();
  });

  it('reads a damaged entry as no keys, and keeps only text keys', () => {
    const storage = memoryStorage();
    storage.setItem(KEYS_ITEM, '{not json');
    const damaged = new KeyRing(storage).key('anthropic');
    storage.setItem(KEYS_ITEM, JSON.stringify({ anthropic: 42, openrouter: 'sk-or-1' }));
    const mixed = new KeyRing(storage);
    expect([damaged, mixed.key('anthropic'), mixed.key('openrouter')]).toEqual([undefined, undefined, 'sk-or-1']);
  });

  it("says when the device wouldn't keep a key, as a blocked storage refuses, and still holds it for the visit", () => {
    const blocked = memoryStorage();
    blocked.setItem = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    const ring = new KeyRing(blocked);
    expect([ring.remember('anthropic', 'sk-1'), ring.key('anthropic'), ring.isRemembered('anthropic')]).toEqual([
      false,
      'sk-1',
      false,
    ]);
  });

  it('works with no device storage at all', () => {
    const ring = new KeyRing(undefined);
    expect([ring.remember('anthropic', 'sk-1'), ring.key('anthropic')]).toEqual([false, 'sk-1']);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/keys.test.ts`
Expected: FAIL: "Cannot find module './keys.ts'".

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/own-key/keys.ts`:

```ts
/** The one localStorage entry "Remember on this device" keeps keys in; "Forget everything" clears it with the rest. */
export const KEYS_ITEM = 'yuhd.keys.v1';

/** A key as providers issue them: visible ASCII with no spaces, the only bytes a browser sends in a header. */
const KEY_SHAPE = /^[\x21-\x7e]+$/;
const NOT_A_KEY = 'That doesn’t look like a key. Copy it again from the provider’s page.';

export type CleanKey = { ok: true; key: string } | { ok: false; problem: string };

/** A pasted key without the spaces and line breaks around it, or why it can't be one. */
export function cleanKey(text: string): CleanKey {
  const key = text.trim();
  return KEY_SHAPE.test(key) ? { ok: true, key } : { ok: false, problem: NOT_A_KEY };
}

function remembered(storage: Storage | undefined): Map<string, string> {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(KEYS_ITEM) ?? '{}');
    if (typeof parsed !== 'object' || parsed === null) return new Map();
    return new Map(Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  } catch {
    // A damaged or unreadable entry is no keys: the visitor pastes the key again.
    return new Map();
  }
}

/**
 * The keys a visit holds, by preset (spec §7): in memory by default; on this device too for the providers the visitor
 * chose "Remember on this device" for.
 */
export class KeyRing {
  readonly #storage: Storage | undefined;
  readonly #held = new Map<string, string>();
  readonly #remembered: Map<string, string>;

  constructor(storage: Storage | undefined = globalThis.localStorage) {
    this.#storage = storage;
    this.#remembered = remembered(storage);
  }

  key(preset: string): string | undefined {
    return this.#held.get(preset) ?? this.#remembered.get(preset);
  }

  isRemembered(preset: string): boolean {
    return this.#remembered.has(preset);
  }

  /** Holds the key for this visit only, and forgets any copy on the device. */
  hold(preset: string, key: string): void {
    this.#held.set(preset, key);
    if (this.#remembered.delete(preset)) this.#store();
  }

  /** Holds the key and keeps it on the device; false when the device wouldn't keep it. */
  remember(preset: string, key: string): boolean {
    this.#held.set(preset, key);
    this.#remembered.set(preset, key);
    if (this.#store()) return true;
    this.#remembered.delete(preset);
    return false;
  }

  forget(preset: string): void {
    this.#held.delete(preset);
    if (this.#remembered.delete(preset)) this.#store();
  }

  forgetAll(): void {
    this.#held.clear();
    this.#remembered.clear();
    this.#store();
  }

  #store(): boolean {
    try {
      if (!this.#storage) return false;
      if (this.#remembered.size === 0) this.#storage.removeItem(KEYS_ITEM);
      else this.#storage.setItem(KEYS_ITEM, JSON.stringify(Object.fromEntries(this.#remembered)));
      return true;
    } catch {
      // Storage can be blocked or full; the key is still held for this visit.
      return false;
    }
  }
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/keys.test.ts`
Expected: PASS. (11 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/lib/reading/own-key/keys.test.ts apps/web/src/lib/reading/own-key/keys.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/own-key/keys.test.ts apps/web/src/lib/reading/own-key/keys.ts
git commit -m "feat(web): keys held for the visit, or remembered on this device when asked" -m "Spec 7: a key lives in memory by default; Remember on this device keeps it in one localStorage entry, which Forget everything clears with the rest. A pasted key is trimmed, and one with a space or a letter no key has is refused before the browser would fail to send it." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 10: Connect OpenRouter

"'Connect OpenRouter' signs in with OAuth PKCE, so there is no key to copy, and pre-fills a spending cap if OpenRouter's sign-in accepts one (§10)... The code comes back in the query string... and is useless without the verifier held by the page" (spec §7). §10's first question is answered: OpenRouter's sign-in takes `limit`, which "prefills the credit limit of the new API key, in US dollars... The user can still change the limit" (openrouter.ai/docs, OAuth guide, 2026-12-22), so the pre-fill stays, at $5 (`SIGN_IN_LIMIT_USD`; the maintainer may choose another amount), with the key named `yuhd.com readings`. `startSignIn` keeps a 43-character verifier and the profile it started from in this tab's `sessionStorage` and returns the sign-in address with its S256 challenge (pinned to RFC 7636's own example). `finishSignIn` trades the returned code and the verifier for the key at OpenRouter's `/api/v1/auth/keys` (codes are single-use and live 10 minutes), forgets the verifier either way, and refuses a code this tab never asked for before sending anything. OpenRouter takes a callback on any port of `localhost`, so plan 2b's e2e can use the sign-in with a stand-in.

**Files:**
- Create: `apps/web/src/lib/reading/own-key/openrouter.ts`
- Test: `apps/web/src/lib/reading/own-key/openrouter.test.ts`

**Interfaces:**
- Consumes: `Fetcher` (Task 6).
- Produces: `OPENROUTER_AUTH`, `OPENROUTER_KEYS`, `SIGN_IN_ITEM`, `SIGN_IN_LIMIT_USD`, `SIGN_IN_KEY_LABEL`, `SignInOptions`, `FinishedSignIn`, `verifierFrom(bytes?)`, `challengeFor(verifier)`, `startSignIn(profileId, callbackUrl, options?): Promise<string>`, `signInCode(search): string | null`, `finishSignIn(code, options?): Promise<FinishedSignIn>` in `lib/reading/own-key/openrouter.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/own-key/openrouter.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  challengeFor,
  finishSignIn,
  OPENROUTER_KEYS,
  SIGN_IN_ITEM,
  SIGN_IN_LIMIT_USD,
  signInCode,
  startSignIn,
  verifierFrom,
} from './openrouter.ts';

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

const PROFILE = '00000000-0000-4000-8000-000000000001';
const CALLBACK = 'https://yuhd.com/reading';

describe('the PKCE pair', () => {
  it("makes the S256 challenge of RFC 7636's own example", async () => {
    expect(await challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });

  it('makes a verifier of 43 URL-safe characters from 32 random bytes', () => {
    const verifier = verifierFrom(new Uint8Array(32).fill(255));
    expect([verifier.length, /^[A-Za-z0-9_-]+$/.test(verifier)]).toEqual([43, true]);
  });
});

describe('startSignIn', () => {
  it("sends the visitor to OpenRouter's sign-in with a challenge, keeping the verifier and profile for the return", async () => {
    // #given a tab's session storage
    const storage = memoryStorage();
    // #when the visitor connects OpenRouter from a profile's reading page
    const address = new URL(await startSignIn(PROFILE, CALLBACK, { storage }));
    const kept = JSON.parse(storage.getItem(SIGN_IN_ITEM) ?? '{}');
    // #then the sign-in names the callback and the challenge of the verifier kept for this profile
    expect([
      `${address.origin}${address.pathname}`,
      address.searchParams.get('callback_url'),
      address.searchParams.get('code_challenge_method'),
      address.searchParams.get('code_challenge'),
      kept.profileId,
    ]).toEqual(['https://openrouter.ai/auth', CALLBACK, 'S256', await challengeFor(kept.verifier), PROFILE]);
  });

  it("pre-fills a spending cap and names the key, which the visitor can still change on OpenRouter's page", async () => {
    const address = new URL(await startSignIn(PROFILE, CALLBACK, { storage: memoryStorage() }));
    expect([address.searchParams.get('limit'), address.searchParams.get('key_label')]).toEqual([
      String(SIGN_IN_LIMIT_USD),
      'yuhd.com readings',
    ]);
  });
});

describe('signInCode', () => {
  it("reads the code OpenRouter's sign-in returns in the address, and nothing else", () => {
    expect([signInCode('?code=abc-123'), signInCode(''), signInCode('?other=1')]).toEqual(['abc-123', null, null]);
  });
});

describe('finishSignIn', () => {
  it('trades the code and the kept verifier for a key, and forgets the verifier', async () => {
    // #given a sign-in started in this tab
    const storage = memoryStorage();
    await startSignIn(PROFILE, CALLBACK, { storage });
    const { verifier } = JSON.parse(storage.getItem(SIGN_IN_ITEM) ?? '{}');
    const sent: Request[] = [];
    const fetcher = async (request: Request): Promise<Response> => {
      sent.push(request.clone());
      return Response.json({ key: 'sk-or-v1-new', user_id: 'user_1' });
    };
    // #when OpenRouter sends the visitor back with a code
    const finished = await finishSignIn('abc-123', { storage, fetch: fetcher });
    // #then the code is traded for the key, for the profile the sign-in started from
    expect([finished, sent[0]?.method, sent[0]?.url, await sent[0]?.json(), storage.getItem(SIGN_IN_ITEM)]).toEqual([
      { ok: true, key: 'sk-or-v1-new', profileId: PROFILE },
      'POST',
      OPENROUTER_KEYS,
      { code: 'abc-123', code_verifier: verifier, code_challenge_method: 'S256' },
      null,
    ]);
  });

  it('refuses a code this tab never asked for, sending nothing', async () => {
    let calls = 0;
    const fetcher = async (): Promise<Response> => {
      calls += 1;
      return Response.json({ key: 'never' });
    };
    expect([await finishSignIn('abc-123', { storage: memoryStorage(), fetch: fetcher }), calls]).toEqual([
      { ok: false, problem: 'This sign-in didn’t start here. Connect OpenRouter again.' },
      0,
    ]);
  });

  it('says so when OpenRouter refuses the code, and forgets the verifier', async () => {
    const storage = memoryStorage();
    await startSignIn(PROFILE, CALLBACK, { storage });
    const fetcher = async (): Promise<Response> =>
      Response.json({ error: { code: 400, message: 'Invalid code' } }, { status: 400 });
    expect([await finishSignIn('stale', { storage, fetch: fetcher }), storage.getItem(SIGN_IN_ITEM)]).toEqual([
      { ok: false, problem: 'OpenRouter didn’t finish the sign-in. Connect OpenRouter again.' },
      null,
    ]);
  });

  it('says OpenRouter is out of reach when the trade never arrives', async () => {
    const storage = memoryStorage();
    await startSignIn(PROFILE, CALLBACK, { storage });
    const fetcher = async (): Promise<Response> => {
      throw new TypeError('Failed to fetch');
    };
    expect(await finishSignIn('abc-123', { storage, fetch: fetcher })).toEqual({
      ok: false,
      problem: 'Can’t reach OpenRouter to finish the sign-in. Check your connection and connect again.',
    });
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/openrouter.test.ts`
Expected: FAIL: "Cannot find module './openrouter.ts'".

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/own-key/openrouter.ts`:

```ts
import type { Fetcher } from './reply.ts';

export const OPENROUTER_AUTH = 'https://openrouter.ai/auth';
export const OPENROUTER_KEYS = 'https://openrouter.ai/api/v1/auth/keys';
/** The tab's sessionStorage entry that carries a sign-in across the trip to OpenRouter and back. */
export const SIGN_IN_ITEM = 'yuhd.openrouter-sign-in.v1';
/**
 * The spending cap, in US dollars, OpenRouter's sign-in pre-fills for the new key (spec §7, §10): about fifty readings
 * at a large model's price. The visitor can change it there; OpenRouter's own default is no cap.
 */
export const SIGN_IN_LIMIT_USD = 5;
/** How the new key is named in the visitor's OpenRouter account. */
export const SIGN_IN_KEY_LABEL = 'yuhd.com readings';

export type SignInOptions = { storage?: Storage | undefined; fetch?: Fetcher };
export type FinishedSignIn = { ok: true; key: string; profileId: string } | { ok: false; problem: string };
type Pending = { verifier: string; profileId: string };

const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

/** A PKCE code verifier from 32 random bytes: 43 URL-safe characters (RFC 7636 §4.1). */
export function verifierFrom(bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(32))): string {
  return base64url(bytes);
}

/** The verifier's S256 challenge: its SHA-256, URL-safe base64 (RFC 7636 §4.2). */
export async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

/**
 * "Connect OpenRouter" (spec §7): the address of OpenRouter's sign-in, with the challenge of a verifier kept in this
 * tab for the profile it started from, a pre-filled spending cap and the key's name. The code OpenRouter sends back is
 * useless without that verifier.
 */
export async function startSignIn(
  profileId: string,
  callbackUrl: string,
  { storage = globalThis.sessionStorage }: SignInOptions = {},
): Promise<string> {
  const verifier = verifierFrom();
  const pending: Pending = { verifier, profileId };
  storage?.setItem(SIGN_IN_ITEM, JSON.stringify(pending));
  const address = new URL(OPENROUTER_AUTH);
  address.searchParams.set('callback_url', callbackUrl);
  address.searchParams.set('code_challenge', await challengeFor(verifier));
  address.searchParams.set('code_challenge_method', 'S256');
  address.searchParams.set('limit', String(SIGN_IN_LIMIT_USD));
  address.searchParams.set('key_label', SIGN_IN_KEY_LABEL);
  return address.toString();
}

/** The code in the address OpenRouter's sign-in returns to, if there is one. */
export function signInCode(search: string): string | null {
  return new URLSearchParams(search).get('code');
}

function takePending(storage: Storage | undefined): Pending | null {
  try {
    const raw = storage?.getItem(SIGN_IN_ITEM);
    storage?.removeItem(SIGN_IN_ITEM);
    const parsed: unknown = JSON.parse(raw ?? 'null');
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { verifier, profileId } = parsed as Record<string, unknown>;
    return typeof verifier === 'string' && typeof profileId === 'string' ? { verifier, profileId } : null;
  } catch {
    // A damaged entry is a sign-in this tab can't finish: the visitor connects again.
    return null;
  }
}

/** Trades the returned code and this tab's verifier for the visitor's key, once: the verifier is forgotten either way. */
export async function finishSignIn(
  code: string,
  { storage = globalThis.sessionStorage, fetch: fetcher = (request) => fetch(request) }: SignInOptions = {},
): Promise<FinishedSignIn> {
  const pending = takePending(storage);
  if (!pending) return { ok: false, problem: 'This sign-in didn’t start here. Connect OpenRouter again.' };
  const request = new Request(OPENROUTER_KEYS, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code, code_verifier: pending.verifier, code_challenge_method: 'S256' }),
  });
  let response: Response;
  try {
    response = await fetcher(request);
  } catch {
    return {
      ok: false,
      problem: 'Can’t reach OpenRouter to finish the sign-in. Check your connection and connect again.',
    };
  }
  const body: unknown = response.ok ? await response.json().catch(() => null) : null;
  const key = typeof body === 'object' && body !== null ? (body as Record<string, unknown>)['key'] : undefined;
  return typeof key === 'string' && key !== ''
    ? { ok: true, key, profileId: pending.profileId }
    : { ok: false, problem: 'OpenRouter didn’t finish the sign-in. Connect OpenRouter again.' };
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/own-key/openrouter.test.ts`
Expected: PASS. (9 tests in this run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/lib/reading/own-key/openrouter.test.ts apps/web/src/lib/reading/own-key/openrouter.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/own-key/openrouter.test.ts apps/web/src/lib/reading/own-key/openrouter.ts
git commit -m "feat(web): Connect OpenRouter, a PKCE sign-in with no key to copy" -m "Spec 7: the page sends the visitor to OpenRouter with the S256 challenge of a verifier kept in this tab, and trades the code it comes back with for a key. A code this tab never asked for is refused before anything is sent, and the verifier is forgotten either way." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 11: Part 1's minor: the class guard reads every way a component names a class

Part 1's deferred minor 9: "the class guard reads only single-quoted strings in class={…} and only .svelte files." Today's components name classes only in the forms it reads, but Part 2's components will add more. The guard now reads double quotes, a template's fixed words, an expression inside a written-out `class` attribute, and Svelte 5's object and list forms (an object form's keys, past the braces nested in it). It still reads only `.svelte` files, by ruling: no `.ts` file in `components/` sets a class, and the Astro pages are where `global.css`'s classes are meant to apply.

**Files:**
- Test: `apps/web/src/components/component-classes.test.ts`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: Nothing new; `markupClasses` in `components/component-classes.test.ts` reads the new forms.

- [ ] **Step 1: Write the failing tests**

In `apps/web/src/components/component-classes.test.ts`, add these tests after `it('reads a class named inside an expression, as Copy prompt takes its own', ...)`, inside the same `describe`:

```ts
  it('reads classes named in double quotes and in the fixed words of a template', () => {
    const source = `<p class={lit ? "lit" : \`dim \${tone}\`}>x</p>`;
    expect(markupClasses(source)).toEqual(['lit', 'dim']);
  });

  it('reads the classes an expression inside a written-out class attribute adds', () => {
    expect(markupClasses(`<li class="row {open ? 'open' : ''}">x</li>`)).toEqual(['row', 'open']);
  });

  it("reads Svelte 5's object and list forms, keys and all, past the braces inside them", () => {
    const source = `<b class={{ quiet: muted, 'go-now': true }}>x</b><i class={['pill', on && "lit"]}>y</i>`;
    expect(markupClasses(source)).toEqual(['quiet', 'go-now', 'pill', 'lit']);
  });
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/components/component-classes.test.ts`
Expected: FAIL: the three new tests (the double quotes and template, the written-out attribute, the object and list forms); the two others pass.

- [ ] **Step 3: Write the code**

In `apps/web/src/components/component-classes.test.ts`, replace `markupClasses` and its comment (from `/** The classes a component's markup gives` to the line before `describe('component classes'`) with:

````ts
const words = (text: string): string[] => text.split(/\s+/).filter((name) => name !== '');

/** The text inside the braces that open at `open`, braces nested inside it included. */
function braced(text: string, open: number): string {
  let depth = 0;
  for (let at = open; at < text.length; at++) {
    if (text[at] === '{') depth += 1;
    if (text[at] === '}') depth -= 1;
    if (depth === 0) return text.slice(open + 1, at);
  }
  return text.slice(open + 1);
}

/** The classes an expression names: an object form's keys, or else its strings, in any quotes, a template's fixed words. */
function expressionClasses(expression: string): string[] {
  const body = expression.trim();
  if (body.startsWith('{')) {
    const keys = /(?:^|[{,])\s*(?:'([^']*)'|"([^"]*)"|([A-Za-z_$][\w$-]*))\s*:/g;
    return [...body.matchAll(keys)].flatMap((m) => words(m[1] ?? m[2] ?? m[3] ?? ''));
  }
  const strings = /'([^']*)'|"([^"]*)"|`([^`]*)`/g;
  return [...body.matchAll(strings)].flatMap((m) => words(m[1] ?? m[2] ?? (m[3] ?? '').replace(/\$\{[^}]*\}/g, ' ')));
}

/** The classes a component's markup gives: written out, by directive, or named inside an expression, in any form. */
function markupClasses(source: string): string[] {
  const markup = source.replace(/<script[\s\S]*?<\/script>/, '').replace(/<style[\s\S]*?<\/style>/, '');
  const attributes = [...markup.matchAll(/\bclass="([^"]*)"/g)].flatMap((m) => {
    const value = m[1] ?? '';
    const inside = [...value.matchAll(/\{([^{}]*)\}/g)].flatMap((part) => expressionClasses(part[1] ?? ''));
    return [...words(value.replace(/\{[^{}]*\}/g, ' ')), ...inside];
  });
  const directives = [...markup.matchAll(/\bclass:([a-zA-Z][\w-]*)/g)].map((m) => m[1] ?? '');
  const expressions = [...markup.matchAll(/\bclass=\{/g)].flatMap((m) =>
    expressionClasses(braced(markup, (m.index ?? 0) + 'class='.length)),
  );
  return [...attributes, ...directives, ...expressions].filter((name) => name !== '');
}
````

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/components/component-classes.test.ts`
Expected: PASS (5 tests in this run). The first test, the guard over every component, still finds no clash.

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/component-classes.test.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/component-classes.test.ts
git commit -m "test(web): the class guard reads every way a component names a class" -m "It read only single-quoted strings in a class expression; it now reads double quotes, a template's fixed words, an expression inside a written-out class attribute, and Svelte 5's object and list forms, so a clash written any of those ways is caught too (Part 1's deferred minor 9)." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 12: Part 1's minor: a chart image is drawn once its words are in

Part 1's deferred minor 2: "the SVG image's fonts are given a fixed 150 ms before drawing; a slow phone may draw the fallback font; the CSP test checks size and violations, not the font." Measured on 2026-12-22: Chromium's `decode()` waits for an SVG image's embedded fonts, so its first drawing is final; WebKit decodes, draws the words invisible (the same pixels as the drawing with its words taken out), and the font lands a frame later. No browser reports when an image's fonts have loaded, but that gives a sign to wait for: `wordsSettled` watches the drawing until it differs from the same drawing without its words, then until it holds still for 100 ms (a second font landing late is in it too), up to WebKit's own 3 s font wait, after which it draws a fallback anyway. The words are taken out as text, not with a `DOMParser`: WebKit counts each `style` attribute a `DOMParser` reads as a breach of the site's policy (the CSP test caught it). The waiting logic is tested with a fake clock; the browser test now asks that a drawing differ from the wordless one as well as the fallback, and fails, on Chromium and WebKit, for a drawing that skips the wait.

**Files:**
- Create: `apps/web/src/components/reading/settle.ts`
- Modify: `apps/web/src/components/reading/chart-image.ts`
- Test: `apps/web/src/components/reading/chart-image.browser.test.ts`, `apps/web/src/components/reading/settle.test.ts`

**Interfaces:**
- Consumes: Nothing from earlier tasks.
- Produces: `Clock`, `SettleOptions`, `SETTLE`, `wordsSettled(look, blank, clock?, options?)` in `components/reading/settle.ts`; `svgPng` waits for its words.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/chart-image.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/chart-image.browser.test.ts b/apps/web/src/components/reading/chart-image.browser.test.ts
index 93facfd..165d16d 100644
--- a/apps/web/src/components/reading/chart-image.browser.test.ts
+++ b/apps/web/src/components/reading/chart-image.browser.test.ts
@@ -71,16 +71,19 @@ describe('a chart figure as an image', () => {
     ]);
   });
 
-  it("draws its Han characters in the font it carries, not the browser's fallback", async () => {
-    // #given the frozen figure, and the same without the fonts it carries
+  it("draws its Han characters in the font it carries: not the browser's fallback, and not hidden for it", async () => {
+    // #given the frozen figure, the same without the fonts it carries, and the same without its words
     const markup = await frozenSvg(figure(), '#03050b');
     const bare = markup.replace(/<style>.*?<\/style>/s, '');
-    // #when both are drawn
+    const wordless = markup.replace(/<text[^>]*>.*?<\/text>/s, '');
+    // #when each is drawn
     const size = { width: 200, height: 100, scale: 1 };
     const carried = await pixels(await svgPng(markup, size));
     const fallback = await pixels(await svgPng(bare, size));
-    // #then they differ
-    expect(carried.some((value, i) => value !== fallback[i])).toBe(true);
+    const blank = await pixels(await svgPng(wordless, size));
+    // #then the carried font is drawn: WebKit hides words until their font lands, so a hasty drawing has none
+    const differs = (a: Uint8ClampedArray, b: Uint8ClampedArray): boolean => a.some((value, i) => value !== b[i]);
+    expect([differs(carried, fallback), differs(carried, blank)]).toEqual([true, true]);
   });
 
   it('draws as a PNG twice the size of the figure, in WebKit as in Chromium', async () => {
```

`apps/web/src/components/reading/settle.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { type Clock, wordsSettled } from './settle.ts';

/** A clock that only moves when something sleeps on it. */
function fakeClock(): Clock & { at: number } {
  const clock = {
    at: 0,
    now: () => clock.at,
    sleep: async (ms: number) => {
      clock.at += ms;
    },
  };
  return clock;
}

const OPTIONS = { wordsWaitMs: 3000, stillMs: 100, lookEveryMs: 16 };

describe('wordsSettled', () => {
  it('waits only for the drawing to hold still when its words are in from the start, as in Chromium', async () => {
    const clock = fakeClock();
    await wordsSettled(() => 'words', 'blank', clock, OPTIONS);
    expect(clock.at).toBe(112);
  });

  it('waits while the words are hidden for their font, then for the drawing to hold still, as in WebKit', async () => {
    // #given a drawing whose words appear 32 ms in, when the embedded font lands
    const clock = fakeClock();
    const look = (): string => (clock.at < 32 ? 'blank' : 'words');
    // #when it settles
    await wordsSettled(look, 'blank', clock, OPTIONS);
    // #then it waited for the words and 100 ms of stillness after them
    expect(clock.at).toBe(144);
  });

  it('starts the still time over when a second font lands late and the drawing changes', async () => {
    const clock = fakeClock();
    const look = (): string => (clock.at < 64 ? 'latin words' : 'latin and han words');
    await wordsSettled(look, 'blank', clock, OPTIONS);
    expect(clock.at).toBe(176);
  });

  it('gives up when the words never come, as WebKit then draws a fallback font anyway', async () => {
    const clock = fakeClock();
    await wordsSettled(() => 'blank', 'blank', clock, OPTIONS);
    expect(clock.at).toBe(3008);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/components/reading/settle.test.ts && pnpm exec vitest run --project browser src/components/reading/chart-image.browser.test.ts src/components/reading/chart-image.csp.browser.test.ts src/components/reading/chart-images.browser.test.ts`
Expected: FAIL: "Cannot find module './settle.ts'" (the browser test passes before the change too: 150 ms is enough on a fast machine, and it guards the change).

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/chart-image.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/chart-image.ts b/apps/web/src/components/reading/chart-image.ts
index c498396..f24f6d9 100644
--- a/apps/web/src/components/reading/chart-image.ts
+++ b/apps/web/src/components/reading/chart-image.ts
@@ -1,4 +1,5 @@
 import { embeddedFonts, type TextRun } from './export-fonts';
+import { wordsSettled } from './settle';
 
 const NS = 'http://www.w3.org/2000/svg';
 /** What draws an SVG's shapes and words, and where: the page's style sheet sets these, so the drawing must carry them. */
@@ -77,22 +78,53 @@ export async function frozenSvg(svg: SVGSVGElement, background: string, margin =
 /** A drawing's size in CSS pixels, and how many image pixels each becomes. */
 export type ImageSize = { width: number; height: number; scale: number };
 
-/**
- * A frozen SVG drawn onto a canvas and saved as a PNG. It loads from a `data:` address, the one kind of image address
- * the site's Content Security Policy takes besides its own. A drawing with no `foreignObject` leaves the canvas clean,
- * so WebKit lets it be read as Chromium does; the fonts inside an SVG image may land a moment after it decodes, so the
- * canvas is drawn after they have.
- */
-export async function svgPng(markup: string, size: ImageSize): Promise<Blob> {
+async function decoded(markup: string, size: ImageSize): Promise<HTMLImageElement> {
   const image = new Image(size.width, size.height);
   image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
   await image.decode();
-  await new Promise((resolve) => setTimeout(resolve, 150));
-  const canvas = document.createElement('canvas');
-  canvas.width = Math.round(size.width * size.scale);
-  canvas.height = Math.round(size.height * size.scale);
+  return image;
+}
+
+function canvasOf(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
+  const canvas = Object.assign(document.createElement('canvas'), { width, height });
   const context = canvas.getContext('2d');
   if (!context) throw new Error('this browser gave no canvas to draw the chart on');
+  return { canvas, context };
+}
+
+/** A drawing's words: its text elements, which never nest, empty ones written as one tag included. */
+const WORDS = /<text\b[^>]*\/>|<text\b[\s\S]*?<\/text>/g;
+
+/**
+ * The same drawing with its words taken out: what WebKit draws while their font is still on its way. Taken out as
+ * text, since WebKit counts each style attribute a DOMParser reads as a breach of the site's policy.
+ */
+const withoutWords = (markup: string): string => markup.replace(WORDS, '');
+
+/** A drawing's pixels at its CSS size, as one string, to tell two drawings apart. */
+function fingerprint(image: HTMLImageElement, size: ImageSize, context: CanvasRenderingContext2D): string {
+  context.clearRect(0, 0, size.width, size.height);
+  context.drawImage(image, 0, 0, size.width, size.height);
+  const data = context.getImageData(0, 0, size.width, size.height).data;
+  let hash = 2166136261;
+  for (const value of data) hash = Math.imul(hash ^ value, 16777619);
+  return (hash >>> 0).toString(36);
+}
+
+/**
+ * A frozen SVG drawn onto a canvas and saved as a PNG. It loads from a `data:` address, the one kind of image address
+ * the site's Content Security Policy takes besides its own. A drawing with no `foreignObject` leaves the canvas clean,
+ * so WebKit lets it be read as Chromium does. Its words' fonts may land after it decodes, so it is drawn once they
+ * have (see SETTLE).
+ */
+export async function svgPng(markup: string, size: ImageSize): Promise<Blob> {
+  const image = await decoded(markup, size);
+  if (withoutWords(markup) !== markup) {
+    const { context: look } = canvasOf(size.width, size.height);
+    const blank = fingerprint(await decoded(withoutWords(markup), size), size, look);
+    await wordsSettled(() => fingerprint(image, size, look), blank);
+  }
+  const { canvas, context } = canvasOf(Math.round(size.width * size.scale), Math.round(size.height * size.scale));
   context.drawImage(image, 0, 0, canvas.width, canvas.height);
   return await new Promise<Blob>((resolve, reject) =>
     canvas.toBlob(
```

`apps/web/src/components/reading/settle.ts`:

```ts
export type Clock = { now(): number; sleep(ms: number): Promise<void> };
export type SettleOptions = { wordsWaitMs: number; stillMs: number; lookEveryMs: number };

const REAL_CLOCK: Clock = {
  now: () => performance.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/**
 * WebKit draws an SVG image's words invisible until their embedded font lands, a frame or more after the image
 * decodes; Chromium has them in at once. So: look until the drawing differs from the same drawing without its words,
 * then until it holds still a moment, in case a second font lands late; past WebKit's 3 s wait for a font it draws a
 * fallback anyway, so looking longer draws nothing new.
 */
export const SETTLE: SettleOptions = { wordsWaitMs: 3000, stillMs: 100, lookEveryMs: 16 };

/** Waits until `look`, a drawing's fingerprint, has its words in and has held still (see SETTLE). */
export async function wordsSettled(
  look: () => string,
  blank: string,
  clock: Clock = REAL_CLOCK,
  options: SettleOptions = SETTLE,
): Promise<void> {
  const started = clock.now();
  let last = look();
  let stillSince = last === blank ? null : started;
  while (clock.now() - started < options.wordsWaitMs) {
    if (stillSince !== null && clock.now() - stillSince >= options.stillMs) return;
    await clock.sleep(options.lookEveryMs);
    const seen = look();
    if (seen === blank) stillSince = null;
    else if (seen !== last || stillSince === null) stillSince = clock.now();
    last = seen;
  }
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/components/reading/settle.test.ts && pnpm exec vitest run --project browser src/components/reading/chart-image.browser.test.ts src/components/reading/chart-image.csp.browser.test.ts src/components/reading/chart-images.browser.test.ts`
Expected: PASS, then PASS on Chromium and WebKit (4 tests in the node run, then 26 in the browser run)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/chart-image.browser.test.ts apps/web/src/components/reading/chart-image.ts apps/web/src/components/reading/settle.test.ts apps/web/src/components/reading/settle.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/chart-image.browser.test.ts apps/web/src/components/reading/chart-image.ts apps/web/src/components/reading/settle.test.ts apps/web/src/components/reading/settle.ts
git commit -m "fix(web): a chart image is drawn once its words are in, not after a fixed 150 ms" -m "WebKit draws an SVG image's words invisible until their embedded font lands, a frame or more after it decodes; a slow phone could outlast the fixed wait and save a chart with no words. The drawing is now watched until it differs from the same drawing without its words and holds still, up to WebKit's own 3 s font wait (Part 1's deferred minor 2). The font test now fails a drawing that skips the wait." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: Finish plan 2a

- [ ] **Step 1: Run every gate on the branch**

```bash
pnpm lint
pnpm --filter @yuhd/web check
pnpm --filter @yuhd/web test
pnpm --filter @yuhd/engine test
pnpm --filter @yuhd/web build && cd apps/web && pnpm exec playwright test && cd ../..
grep -rn '{@html\|innerHTML\|outerHTML\|insertAdjacentHTML' apps/web/src --include='*.svelte' --include='*.ts' --exclude='*.test.ts'
grep -rn "from '@yuhd/engine'" apps/web/src/lib/reading apps/web/src/components/reading | grep -v 'import type'
grep -rn "setAttribute('style'" apps/web/src --include='*.svelte' --include='*.ts' --exclude='*.test.ts'
grep -c '"dependencies"' apps/web/package.json && git diff 3463d75 -- apps/web/package.json
```

Expected: lint and check clean; every test passes (web 1,978 and the speed test, engine 1,471 with 2 skipped, e2e 216 passed and 45 skipped by project); the three greps print nothing; `package.json` unchanged (no runtime dependency added).

- [ ] **Step 2: Rule on what this plan leaves**

Record in the ledger:

- `Ruling: Part 1's deferred minor 4 (readings imported before the imported flag carry none) has no fix — nothing on a device tells such a reading from one made there, and /reading was unlinked for the day such imports could happen — cost if wrong: an old import's notes named from its file's prompt.`
- Part 1's deferred minor 6 moves to plan 2b, which reworks the reading page.
- Every ruling made and every deferred minor of this plan's own review.

- [ ] **Step 3: Hand off to plan 2b**

Plan 2a is done when Task 1's comps are approved and this plan's final review passes. Nothing here ships on its own (the policy's wider `connect-src` and the chart image's font wait go live with the next push). Plan 2b is written next, from the approved comps and this plan's modules: the own-key path on `/reading` (spec §7, §2.3 step 5), with Part 1's minor 6, the stand-in-provider e2e tests and the maintainer's per-provider checklist (§8.2). Carry these into plan 2b:

- Chrome's Local Network Access: the first request to a local server should come from the visitor's gesture (Connect, or choosing the server). Google's guide also asks for `targetAddressSpace: 'loopback'` on the fetch; a Chromium 160 run while this plan was written reached `localhost` without it once the permission was given. Check both in plan 2b's checklist.
- Safari can't reach the local servers at all; the page may say so before the visitor tries.
- The checklist (spec §8.2, "one real reading with each preset") is where xAI's wildcard preflight, Gemini's key rules (unrestricted standard keys refused since 2026-05-28) and LM Studio's CORS headers are seen for real.
- The newer Claude models (`claude-opus-5-6`, `claude-sonnet-5-6`) are served but weren't in the prompt's evals; the presets recommend the two that were.

Next, as the overview orders it: plan 2b (the page), then 3c (the plain-language meanings, with its own short spec), phase 4 (the free reading service) and phase 5 (the launch).
