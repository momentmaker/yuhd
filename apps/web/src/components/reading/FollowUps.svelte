<script lang="ts">
import { untrack } from 'svelte';
import { parseReading } from '../../lib/reading/markdown';
import { QUESTION_MAX } from '../../lib/reading/menu';
import type { Place, PromptFact } from '../../lib/reading/notes';
import { askedOn, type FollowUpWith } from '../../lib/reading/own-key/follow-ups';
import { type Problem, problemWords } from '../../lib/reading/own-key/problems';
import { shownText } from '../../lib/reading/own-key/writing';
import type { ThreadTurn } from '../../lib/reading/record';
import Prose from './Prose.svelte';

/**
 * "Your questions", the reading's last page (spec §7, own-key comps decision 11): each question under the day it was
 * asked, each answer with its marks checked against the reading's IDs, and a box to ask the next, the page's one
 * Ember. An answer being written ends at the writing point, with Stop.
 */
export type Answering = { question: string; at: string; text: string; live: boolean; problem: Problem | null };
type Props = {
  thread: readonly ThreadTurn[];
  ids: ReadonlySet<string>;
  facts: ReadonlyMap<string, readonly PromptFact[]>;
  place: (id: string) => Place;
  href: (id: string) => string;
  /** What the next question is asked with; null when no key is held, and the page says how to get one. */
  asking: FollowUpWith | null;
  /** The answer being written, or the last one's problem. */
  answer: Answering | null;
  /** Why Ask waits: the chart this reading was written for is still being rebuilt, or couldn't be. Null once it can ask. */
  waiting: string | null;
  onask: (question: string) => void;
  onstop: () => void;
  timeZone: string;
  /** No motion (`?still` or reduced motion): an answer's writing point rests. */
  still: boolean;
};
let { thread, ids, facts, place, href, asking, answer, waiting, onask, onstop, timeZone, still }: Props = $props();
const uid = $props.id();

let question = $state('');
let box = $state<HTMLTextAreaElement>();
/** Ask was pressed with nothing in the box: the page says a question comes first, until one is typed. */
let empty = $state(false);
let kept = untrack(() => thread.length);

// The box clears once its question's answer is kept in the thread; a question that failed stays to be asked again.
$effect(() => {
  if (thread.length > kept) question = '';
  kept = thread.length;
});

const pairs = $derived(
  thread.flatMap((turn, i) =>
    turn.role === 'visitor'
      ? [{ question: turn, answer: thread[i + 1]?.role === 'reader' ? thread[i + 1] : undefined }]
      : [],
  ),
);
const writing = $derived(answer?.live === true);
/** Ask stays lit at rest, the page's Ember (comps decision 11); it waits only while an answer is written, or the chart. */
const canAsk = $derived(waiting === null && !writing && asking !== null);
const emptyNow = $derived(empty && question.trim() === '');

const day = (at: string): string => askedOn(at, timeZone);

function askedWith(chosen: FollowUpWith): string {
  const by = chosen.preset.local ? `${chosen.preset.name} on this computer` : `your ${chosen.preset.name} key`;
  return `Asked with ${by}, ${chosen.model.name}, with the prompt, the reading and these questions so far.`;
}

function submit(event: SubmitEvent): void {
  event.preventDefault();
  if (!canAsk) return;
  if (question.trim() === '') {
    empty = true;
    box?.focus();
    return;
  }
  empty = false;
  onask(question.trim());
}
</script>

<p class="questions-sub">
  Ask what the reading left open. Each answer is checked against the chart this reading was written for.
</p>

{#each pairs as pair, i (i)}
  <p class="turn-asked"><span class="turn-day">You asked, {day(pair.question.at)}</span><span>{pair.question.text}</span></p>
  {#if pair.answer}
    <Prose blocks={parseReading(pair.answer.text, ids)} {facts} {place} {href} />
  {/if}
{/each}

{#if answer && (answer.live || answer.text !== '')}
  <p class="turn-asked"><span class="turn-day">You asked, {day(answer.at)}</span><span>{answer.question}</span></p>
  <Prose blocks={parseReading(shownText(answer.text), ids)} {facts} {place} {href} writing={answer.live} {still} />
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
    bind:value={question}
    bind:this={box}
  ></textarea>
  {#if asking}
    <!-- While an answer is written, Stop takes Ask's place, so nothing moves when the answer is kept. -->
    <div class="ask-act">
      {#if writing}
        <button type="button" class="follow-stop" onclick={onstop}><i aria-hidden="true"></i>Stop</button>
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
      <p class="follow-problem" role="alert">{problemWords(answer.problem, asking.preset, asking.model.id)}</p>
    {/if}
    {#if emptyNow}
      <p class="ask-first" id="{uid}-first">Write your question first.</p>
    {/if}
    {#if waiting}
      <p class="ask-waits" id="{uid}-waits">{waiting}</p>
    {/if}
    <p class="asked-with" id="{uid}-with">{askedWith(asking)}</p>
  {:else}
    <p class="asked-with" id="{uid}-with">
      To ask, write with your own key: choose a provider under A new reading, and come back to this page.
    </p>
  {/if}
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
