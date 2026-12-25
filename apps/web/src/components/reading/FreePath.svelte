<script lang="ts">
import { onDestroy, tick } from 'svelte';
import type { FreeAnswer, FreeStatus, FreeToken } from '../../lib/reading/free/api';
import type { Check } from '../../lib/reading/free/turnstile';
import { codeWords, openingTime, resendWords, statusLine, verifyWords } from '../../lib/reading/free/words';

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
  /** `replaces` names the address a code went to before, which the visitor has since corrected, so its hold can go. */
  askCode: (email: string, turnstile: string, replaces?: string) => Promise<FreeAnswer<{ heldUntil: string }>>;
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
  'Your chart, your question and any places you name pass through our server to Anthropic or OpenAI, which writes the reading under its API terms, and aren’t kept. We keep a hashed email and the date for 30 days, a hashed internet address for the day, and a hash of the chart for 7 days.';
/** The Worker's free-reading code, so what the note says can be checked. */
const SERVER_CODE = 'https://github.com/momentmaker/yuhd/tree/main/apps/web/worker/free';
const CHECK_FAILED = 'The check that keeps robots out couldn’t run. Try again.';
const NOT_SIX = 'The code is the six digits in the email.';

let stage = $state<'closed' | 'email' | 'code'>('closed');
let email = $state('');
let code = $state('');
let heldUntil = $state('');
let busy = $state(false);
let said = $state<string | null>(null);
let again = $state(false);
/** The code itself was wrong, so its field is marked and pointed at why; no other problem marks it. */
let wrongCode = $state(false);
let checkBox = $state<HTMLElement | null>(null);
let emailInput = $state<HTMLInputElement | null>(null);
let codeInput = $state<HTMLInputElement | null>(null);
let rendering: Promise<Check> | null = null;
/** The address the last code went to: a different one asked for next replaces it (a deferred minor). */
let sentTo: string | null = null;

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
  const address = email.trim();
  const asked = await askCode(address, answer, sentTo && sentTo !== address ? sentTo : undefined);
  checked.renew();
  if (!asked.ok) {
    // Asked again while a code holds the reading, too many is a minute too soon or past the third, not a day's end.
    const resend = stage === 'code' && asked.refusal.kind === 'too-many';
    said = resend ? resendWords(heldUntil, now(), timeZone) : codeWords(asked.refusal, now(), timeZone);
    return false;
  }
  heldUntil = asked.value.heldUntil;
  sentTo = address;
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
  wrongCode = false;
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
    wrongCode = true;
    codeInput?.focus();
    return;
  }
  busy = true;
  try {
    const verified = await verifyCode(email.trim(), digits);
    wrongCode = !verified.ok && verified.refusal.kind === 'wrong-code';
    if (verified.ok) onverified(verified.value);
    else said = verifyWords(verified.refusal);
  } finally {
    busy = false;
  }
}

async function another(): Promise<void> {
  stage = 'email';
  said = null;
  wrongCode = false;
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
      <p class="data-note">{DATA_NOTE} <a href={SERVER_CODE}>Read the server’s code</a>.</p>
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
        <p class="note sent" role="status">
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
            aria-invalid={wrongCode}
            aria-describedby={wrongCode ? `${uid}-code-problem` : undefined}
            oninput={() => (wrongCode = false)}
            bind:value={code}
            bind:this={codeInput}
          />
          <div class="free-actions">
            <button type="submit" class={quiet ? 'quiet' : 'go'} disabled={busy || !ready}>
              Write my reading
              {#if !quiet}{@render arrow()}{/if}
            </button>
          </div>
          {#if said}<p class="problem" id="{uid}-code-problem" role="alert">{said}</p>{/if}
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

  /* The code's label sits as far under the line that sent it as the email's under its note. */
  .note.sent {
    margin-bottom: 22px;
  }

  .line {
    display: block;
    width: 100%;
    max-width: 30ch;
    padding: 6px 0;
    border: 0;
    border-bottom: 1px solid var(--ink-3);
    border-radius: 0;
    background: transparent;
    font: inherit;
    font-size: 19px;
    color: var(--ink);
    outline: none;
    -webkit-appearance: none;
    appearance: none;
  }

  /* Focus as DESIGN.md's inputs take it: the Arc Light rule and a faint wash, never a box (the finish review). */
  .line:focus {
    border-color: var(--arc);
    background: rgb(255 226 180 / 0.06);
  }

  .line[aria-invalid='true'] {
    border-color: var(--error);
  }

  /* Lining figures, so a 0 never reads as an o; room for a code typed as 123 456. */
  .line.code {
    max-width: 11ch;
    letter-spacing: 0.24em;
    font-variant-numeric: lining-nums tabular-nums;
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
