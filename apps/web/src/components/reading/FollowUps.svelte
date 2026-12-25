<script lang="ts">
import { tick, untrack } from 'svelte';
import type { FreeProvider } from '../../lib/reading/free/api';
import { parseReading } from '../../lib/reading/markdown';
import { QUESTION_MAX } from '../../lib/reading/menu';
import type { Place, PromptFact } from '../../lib/reading/notes';
import { askedOn, type FollowUpWith } from '../../lib/reading/own-key/follow-ups';
import { type AnswerEnd, answerWords, type Problem } from '../../lib/reading/own-key/problems';
import { shownText } from '../../lib/reading/own-key/writing';
import { asksAboutPlace } from '../../lib/reading/place-question';
import type { ThreadTurn } from '../../lib/reading/record';
import Prose from './Prose.svelte';

/**
 * "Your questions", the reading's last page (spec §7, own-key comps decision 11): each question under the day it was
 * asked, each answer with its marks checked against the reading's IDs, and a box to ask the next, the page's one
 * Ember. An answer being written ends at the writing point, with Stop.
 */
export type Answering = {
  question: string;
  at: string;
  text: string;
  live: boolean;
  problem: Problem | AnswerEnd | null;
  /** A free question's problem, in the words the page gave it. */
  words?: string | null;
};
/** A free reading's questions, asked through the Worker (free-reading spec §2 step 5): its model, and how many are left. */
export type FreeAsking = { free: true; provider: FreeProvider; name: string; left: number };
type Props = {
  thread: readonly ThreadTurn[];
  ids: ReadonlySet<string>;
  facts: ReadonlyMap<string, readonly PromptFact[]>;
  place: (id: string) => Place;
  href: (id: string) => string;
  /** What the next question is asked with: a key, or a free reading's token; null with neither, and the page says why. */
  asking: FollowUpWith | FreeAsking | null;
  /** The answer being written, or the last one's problem. */
  answer: Answering | null;
  /** Why Ask waits: the chart this reading was written for is still being rebuilt, or couldn't be. Null once it can ask. */
  waiting: string | null;
  onask: (question: string) => void;
  onstop: () => void;
  timeZone: string;
  /** No motion (`?still` or reduced motion): an answer's writing point rests. */
  still: boolean;
  /** The question in the box, held by the page so a page turn keeps it. */
  draft?: string;
  /** The reading's IDs couldn't be rebuilt on this device: its answers' tags are drawn, unchecked. */
  unchecked?: boolean;
  /** Why this reading can't be asked about here, said in place of how to get a key: a free reading's questions closed. */
  closed?: string | null;
  /** Starts a new reading with "Where you belong", offered under a question about a place; none for a child's. */
  onplace?: (() => void) | undefined;
};
let {
  thread,
  ids,
  facts,
  place,
  href,
  asking,
  answer,
  waiting,
  onask,
  onstop,
  timeZone,
  still,
  draft = $bindable(''),
  unchecked = false,
  closed = null,
  onplace,
}: Props = $props();
const uid = $props.id();

let box = $state<HTMLTextAreaElement>();
let stopButton = $state<HTMLButtonElement>();
/** Said to a screen reader as an answer is kept. */
let said = $state('');
/** Ask was pressed with nothing in the box: the page says a question comes first, until one is typed. */
let empty = $state(false);
let kept = untrack(() => thread.length);

// The box clears once its question's answer is kept in the thread; a question that failed stays to be asked again.
$effect(() => {
  if (thread.length > kept) {
    draft = '';
    said = 'Answered, and kept with the reading.';
  }
  kept = thread.length;
});

const pairs = $derived(
  thread.flatMap((turn, i) =>
    turn.role === 'visitor'
      ? [{ question: turn, answer: thread[i + 1]?.role === 'reader' ? thread[i + 1] : undefined }]
      : [],
  ),
);
/** The answer shown as written is in the thread now: the kept turn takes its place, so nothing moves. */
const keptNow = $derived(
  answer !== null &&
    thread.some((turn) => turn.role === 'visitor' && turn.at === answer.at && turn.text === answer.question),
);
const writing = $derived(answer?.live === true && !keptNow);
let wasWriting = untrack(() => writing);

// Ask gives way to Stop as an answer starts, and Stop back to the box as it ends: the focus goes with them.
$effect(() => {
  const now = writing;
  untrack(() => {
    if (now && !wasWriting) {
      said = '';
      void tick().then(() => stopButton?.focus());
    } else if (!now && wasWriting) {
      void tick().then(() => {
        if (!document.activeElement || document.activeElement === document.body) box?.focus();
      });
    }
    wasWriting = now;
  });
});
/** Ask stays lit at rest, the page's Ember (comps decision 11); it waits only while an answer is written, or the chart. */
const used = $derived(asking !== null && 'free' in asking && asking.left <= 0);
const canAsk = $derived(waiting === null && !writing && asking !== null && !used);
const emptyNow = $derived(empty && draft.trim() === '');

const day = (at: string): string => askedOn(at, timeZone);

function askedWith(chosen: FollowUpWith | FreeAsking): string {
  if ('free' in chosen) {
    if (chosen.left <= 0) return 'That was this free reading’s last question.';
    const left = `${chosen.left} ${chosen.left === 1 ? 'question' : 'questions'} left`;
    return `Asked of ${chosen.name}, free, with the prompt, the reading and these questions so far. ${left}.`;
  }
  const by = chosen.preset.local ? `${chosen.preset.name} on this computer` : `your ${chosen.preset.name} key`;
  return `Asked with ${by}, ${chosen.model.name}, with the prompt, the reading and these questions so far.`;
}

/** An answer's problem in words: a free one's as the page gave them, one asked with a key as its provider's. */
function problemText(failed: Answering, chosen: FollowUpWith | FreeAsking): string {
  if (failed.words) return failed.words;
  if (!failed.problem || 'free' in chosen) return '';
  return answerWords(failed.problem, chosen.preset, chosen.model.id);
}

function submit(event: SubmitEvent): void {
  event.preventDefault();
  if (!canAsk) return;
  if (draft.trim() === '') {
    empty = true;
    box?.focus();
    return;
  }
  empty = false;
  onask(draft.trim());
}
</script>

<p class="questions-sub">
  Ask what the reading left open. Each answer is checked against the chart this reading was written for.
</p>

{#each pairs as pair, i (i)}
  <p class="turn-asked"><span class="turn-day">You asked, {day(pair.question.at)}</span><span class="turn-words">{pair.question.text}</span></p>
  {#if pair.answer}
    <Prose blocks={parseReading(pair.answer.text, ids)} {facts} {place} {href} {unchecked} />
  {/if}
{/each}

{#if answer && !keptNow && (answer.live || answer.text !== '')}
  <p class="turn-asked"><span class="turn-day">You asked, {day(answer.at)}</span><span class="turn-words">{answer.question}</span></p>
  <Prose blocks={parseReading(shownText(answer.text), ids)} {facts} {place} {href} writing={answer.live} {still} {unchecked} />
{/if}

<form class="ask-box" aria-labelledby="{uid}-ask" onsubmit={submit}>
  <label class="ask-field" id="{uid}-ask" for="{uid}-question">Ask about this reading</label>
  <textarea
    id="{uid}-question"
    maxlength={QUESTION_MAX}
    placeholder="One question, in your own words"
    aria-describedby={[emptyNow ? `${uid}-first` : '', asking && waiting ? `${uid}-waits` : '', `${uid}-with`]
      .filter(Boolean)
      .join(' ')}
    readonly={writing}
    class:asked={writing}
    bind:value={draft}
    bind:this={box}
  ></textarea>
  <div aria-live="polite">
    {#if onplace && asksAboutPlace(draft)}
      <p class="of-a-place">
        This sounds like a question about a place. A new reading with “Where you belong” can read the map of your birth
        sky. <button type="button" onclick={onplace}>Start one</button>
      </p>
    {/if}
  </div>
  {#if asking}
    <!-- While an answer is written, Stop takes Ask's place, so nothing moves when the answer is kept. -->
    <div class="ask-act">
      {#if writing}
        <button type="button" class="follow-stop" bind:this={stopButton} onclick={onstop}><i aria-hidden="true"></i>Stop</button>
      {:else}
        <button type="submit" class="go" disabled={!canAsk}>
          Ask
          <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true">
            <path d="M1 7h16M12 2l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8"></path>
          </svg>
        </button>
      {/if}
    </div>
    {#if answer?.problem && !answer.live}
      <p class="follow-problem" role="alert">{problemText(answer, asking)}</p>
    {/if}
    {#if emptyNow}
      <p class="ask-first" id="{uid}-first">Write your question first.</p>
    {/if}
    {#if waiting}
      <p class="ask-waits" id="{uid}-waits">{waiting}</p>
    {/if}
    <p class="asked-with" id="{uid}-with">{askedWith(asking)}</p>
  {:else if waiting}
    <!-- With no key held, why it can't be asked comes first: a key wouldn't help yet, or here. -->
    <p class="ask-waits" id="{uid}-with">{waiting}</p>
  {:else if closed}
    <p class="asked-with" id="{uid}-with">{closed}</p>
  {:else}
    <p class="asked-with" id="{uid}-with">
      To ask, paste your own key for a provider under A new reading, then come back to this page.
    </p>
  {/if}
  <p class="visually-hidden" role="status">{said}</p>
</form>

<style>
  .questions-sub {
    max-width: 56ch;
    margin: 0 0 40px;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-2);
  }

  .turn-asked {
    max-width: 58ch;
    margin: 34px 0 14px;
    font-size: 19px;
    font-style: italic;
    color: var(--ink-2);
  }

  .turn-day {
    display: block;
    margin-bottom: 4px;
    font: 600 13px/1.3 var(--face-caps);
    font-style: normal;
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  /* A question keeps the lines the visitor gave it. */
  .turn-words {
    white-space: pre-line;
  }

  .follow-stop {
    display: inline-flex;
    gap: 10px;
    align-items: center;
    padding: 8px 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 18px;
    color: var(--ink);
    cursor: pointer;
  }

  .follow-stop i {
    width: 10px;
    height: 10px;
    border: 1px solid currentcolor;
    border-radius: 2px;
  }

  .ask-box {
    margin-top: 40px;
    padding-top: 22px;
    border-top: 1px solid rgb(241 234 217 / 0.1);
  }

  .ask-field {
    display: block;
    margin: 0 0 12px;
    font: 600 15px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  textarea {
    display: block;
    width: 100%;
    max-width: 62ch;
    min-height: 84px;
    margin: 0 0 18px;
    padding: 6px 0;
    border: 0;
    border-bottom: 1px solid var(--ink-3);
    background: transparent;
    font: inherit;
    font-size: 18px;
    color: var(--ink);
    resize: vertical;
  }

  textarea:focus {
    border-color: var(--arc);
    outline: none;
  }

  /* The question being answered stays in the box, quiet, to ask again should the answer fail. */
  textarea.asked {
    color: var(--ink-3);
  }

  .of-a-place {
    max-width: 58ch;
    margin: 0 0 18px;
    font-size: 16px;
    font-style: italic;
    line-height: 1.5;
    color: var(--ink-2);
  }

  .of-a-place button {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-style: normal;
    color: var(--ink);
    text-decoration: underline;
    text-decoration-color: var(--arc-soft);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  .ask-act {
    display: flex;
    align-items: center;
    min-height: 53px;
  }

  textarea::placeholder {
    font-style: italic;
    color: var(--ink-3);
  }

  .follow-problem {
    max-width: 58ch;
    margin: 16px 0 0;
    font-size: 17px;
    line-height: 1.5;
    color: var(--error);
  }

  .ask-first {
    max-width: 58ch;
    margin: 16px 0 0;
    font-size: 17px;
    line-height: 1.5;
    color: var(--ink-3);
  }

  .ask-waits {
    max-width: 58ch;
    margin: 16px 0 0;
    font-size: 17px;
    line-height: 1.5;
    color: var(--ink-2);
  }

  .asked-with {
    max-width: 58ch;
    margin: 12px 0 0;
    font-size: 15px;
    font-style: italic;
    color: var(--ink-3);
  }
</style>
