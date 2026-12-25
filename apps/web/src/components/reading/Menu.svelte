<script lang="ts">
import { type Snippet, tick } from 'svelte';
import {
  MAX_TICKS,
  QUESTION_MAX,
  type ReadingRequest,
  type RequestPlaces,
  type TickId,
  ticksFor,
  VOICES,
  type Voice,
} from '../../lib/reading/menu';
import type { PromptFact } from '../../lib/reading/notes';
import { asksAboutPlace } from '../../lib/reading/place-question';
import { whatItReads } from '../../lib/reading/reads';
import HanText from '../chart/HanText.svelte';
import Mark from './Mark.svelte';

/** Where "Take it to a chat" sends the visitor: each opens in a new tab, and the visitor pastes the prompt there. */
const CHAT_APPS = [
  { name: 'ChatGPT', href: 'https://chatgpt.com/' },
  { name: 'Claude', href: 'https://claude.ai/new' },
  { name: 'Gemini', href: 'https://gemini.google.com/app' },
] as const;

/**
 * A new reading (spec §3.2 and §3.3): the core line, up to three questions, one of the visitor's own and a voice, then
 * the copy path. Copy prompt is the page's one Ember until a pasted reading waits to be kept; then it turns quiet.
 * Download saves the prompt with the three charts' images, for a chat that takes pictures.
 */
type Props = {
  child: boolean;
  age: number;
  /** The birth time is a range, so the reading leaves out what depends on it. */
  rough: boolean;
  /** The profile has a kept reading, so the core is short (spec §4.1). */
  returning: boolean;
  /** The charts and the year are worked out, so the prompt can be made. */
  ready: boolean;
  quiet: boolean;
  /** Makes the prompt for the request and copies it; `copied` is false when the browser refused the clipboard. */
  oncopy: (request: ReadingRequest) => Promise<{ copied: boolean; prompt: string }>;
  /** Makes the prompt for the request and saves it with the chart images; false when the images couldn't be drawn. */
  ondownload: (request: ReadingRequest) => Promise<boolean>;
  /** Today's chart as the prompt words it, for what the chosen questions will read. */
  facts?: ReadonlyMap<string, readonly PromptFact[]>;
  /** The chosen questions, bound so the page's sky band can light what they read. */
  ticks?: TickId[];
  /** The voice and the visitor's question, bound so they outlast the menu while a reading is written. */
  voice?: Voice;
  question?: string;
  /** The places named for "Where you belong", which go with the request only while it is chosen. */
  places?: RequestPlaces;
  /** That question's sentence, globe and lines, shown while it is chosen (where-you-belong spec §2). */
  belong?: Snippet;
  /** A second path, the own key's, handed the menu's request to read when it asks (own-key comps decision 1). */
  path?: Snippet<[() => ReadingRequest]>;
  /** The second path leads the menu's foot, set before "Take it to a chat" (own-key comps decision 5). */
  pathLeads?: boolean;
  /** The free path, first among the second paths after "Take it to a chat" (free-reading spec §2 step 1). */
  free?: Snippet<[() => ReadingRequest]>;
};
let {
  child,
  age,
  rough,
  returning,
  ready,
  quiet,
  oncopy,
  ondownload,
  facts = new Map(),
  ticks = $bindable([]),
  voice = $bindable('gentle'),
  question = $bindable(''),
  places = { home: null, wonder: [] },
  belong,
  path,
  pathLeads = false,
  free,
}: Props = $props();
const uid = $props.id();

let status = $state('');
let byHand = $state<string | null>(null);
let drawing = $state(false);
let manual = $state<HTMLTextAreaElement | null>(null);

const menu = $derived(ticksFor(child));
const reads = $derived(whatItReads(ticks, facts));
const full = $derived(ticks.length >= MAX_TICKS);
const limit = $derived(
  ticks.length === 0
    ? 'Up to three, if you like. The core is always in.'
    : full
      ? "That's three. Unchoose one to pick another."
      : `${MAX_TICKS - ticks.length} more, if you like.`,
);
const chosen = $derived(ticks.length > 0 || question.trim() !== '');

function toggle(id: TickId): void {
  if (ticks.includes(id)) ticks = ticks.filter((t) => t !== id);
  else if (!full) ticks = [...ticks, id];
}

const belongs = $derived(ticks.includes('belong'));
/** A question about a place is offered the map, never given it unasked. */
const offered = $derived(!child && !belongs && asksAboutPlace(question));
let earth = $state<HTMLElement | null>(null);

async function addTheMap(): Promise<void> {
  toggle('belong');
  await tick();
  earth?.focus({ preventScroll: true });
  earth?.scrollIntoView({ block: 'start' });
}

const request = (): ReadingRequest => ({
  ticks: [...ticks],
  voice,
  question: question.trim(),
  child,
  ...(belongs ? { places } : {}),
});

async function copy(): Promise<void> {
  const made = await oncopy(request());
  byHand = made.copied ? null : made.prompt;
  status = made.copied
    ? 'Copied. Paste it into a chat, then bring the reading back here.'
    : "This browser didn't let the page copy. The prompt is below: select it and copy it.";
  if (!made.copied) {
    await tick();
    manual?.select();
  }
}

/** Saves the prompt with the charts; however the drawing ends, Download can be asked for again. */
async function download(): Promise<void> {
  drawing = true;
  status = 'Drawing your charts for the download…';
  let saved = false;
  try {
    saved = await ondownload(request());
  } catch (error) {
    console.error('yuhd: the download could not be made', error);
  } finally {
    drawing = false;
  }
  status = saved
    ? 'Saved. Paste prompt.md into a chat, with the images if it takes them, then bring the reading back here.'
    : "This browser couldn't draw the charts for the download. Copy prompt still works.";
}
</script>

<h1 tabindex="-1">A new reading</h1>
<p class="sub">
  {#if child}
    Written for a parent: understanding your child, who is {age}. Every reading begins with who they are, and where the
    three traditions agree and pull apart.
  {:else}
    Every reading begins with who you are, and where the three traditions agree and pull apart.
  {/if}
</p>
{#if rough}
  <p class="note">Your birth time is known only roughly, so the reading leaves out what depends on it.</p>
{/if}

<p class="label" id="{uid}-choose">Choose up to three</p>
<ul class="ticks" aria-labelledby="{uid}-choose">
  {#each menu as item (item.id)}
    {@const on = ticks.includes(item.id)}
    <li>
      <button
        type="button"
        class="tick"
        aria-pressed={on}
        aria-disabled={!on && full}
        onclick={() => toggle(item.id)}><b>{item.label}</b><span>{item.question}</span></button
      >
    </li>
  {/each}
</ul>
<p class="limit" aria-live="polite">{limit}</p>
{#if reads.lines.length > 0}
  <p class="lights">the sky above lights what it will read</p>
  <ul class="reads" aria-label="What it will read">
    {#each reads.lines as line, i (i)}<li><Mark tradition={line.tradition} size={10} /><span><HanText text={line.text} /></span></li>{/each}
  </ul>
{/if}

<label class="field">
  <span class="label">One question of your own</span>
  <input
    class="line-input"
    type="text"
    maxlength={QUESTION_MAX}
    placeholder="Optional. For example: why do I keep starting over?"
    bind:value={question}
  />
</label>
<div class="offer" aria-live="polite">
  {#if offered}
    <p>
      This sounds like a question about a place.
      {#if full}
        Unchoose one above to add the map of your birth sky.
      {:else}
        <button type="button" class="quiet" onclick={() => void addTheMap()}>Add the map of your birth sky</button>
      {/if}
    </p>
  {/if}
</div>

{#if belong && belongs}
  <section class="belong" aria-label="Where you belong" tabindex="-1" bind:this={earth}>{@render belong()}</section>
{/if}

<fieldset class="field">
  <legend class="label">In what voice</legend>
  <div class="voices">
    {#each Object.entries(VOICES) as [id, entry] (id)}
      <label class="voice"
        ><input class="visually-hidden" type="radio" name="{uid}-voice" value={id} bind:group={voice} />{entry.label}</label
      >
    {/each}
  </div>
</fieldset>

{#if returning && chosen}
  <p class="note">This chart has been read here before, so the core is short and the parts you chose get more room.</p>
{/if}

{#if path && pathLeads}{@render path(request)}{/if}

<section class="take" aria-labelledby="{uid}-take">
  <p class="label" id="{uid}-take">Take it to a chat</p>
  <p class="data-note">Nothing leaves this device until you paste it.</p>
  <div class="take-actions">
    <button type="button" class={quiet ? 'quiet' : 'go'} disabled={!ready} onclick={() => void copy()}>
      Copy prompt
      {#if !quiet}
        <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true">
          <path d="M1 7h16M12 2l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8"></path>
        </svg>
      {/if}
    </button>
    <span class="chats">
      {#each CHAT_APPS as app (app.name)}
        <a class="quiet" href={app.href} target="_blank" rel="noopener noreferrer"
          >{app.name}<svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">
            <path d="M3 1h7v7M10 1 1 10" fill="none" stroke="currentColor" stroke-width="1.2"></path>
          </svg><span class="visually-hidden"> (opens in a new tab)</span></a
        >
      {/each}
      <button type="button" class="quiet" disabled={!ready || drawing} onclick={() => void download()}>Download</button>
    </span>
  </div>
  <p class="copied" role="status">{ready ? status : 'Working out your charts first…'}</p>
  {#if byHand !== null}
    <textarea class="manual" readonly aria-label="The prompt, to copy by hand" bind:this={manual}>{byHand}</textarea>
  {/if}
</section>

{#if free}{@render free(request)}{/if}

{#if path && !pathLeads}{@render path(request)}{/if}

<style>
  h1 {
    outline: none;
    margin: 0 0 10px;
    font-size: clamp(40px, 4.2vw, 58px);
    font-weight: 300;
    letter-spacing: -0.012em;
    line-height: 1.04;
  }

  .sub {
    max-width: 56ch;
    margin: 0 0 40px;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-2);
  }

  .note {
    max-width: 58ch;
    margin: -12px 0 30px;
    font-size: 16px;
    font-style: italic;
    color: var(--ink-2);
  }

  .label {
    display: block;
    margin: 0 0 12px;
    padding: 0;
    font: 600 15px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  .ticks {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2px 28px;
    margin: 0 0 18px;
    padding: 0;
    list-style: none;
  }

  .tick {
    position: relative;
    display: block;
    width: 100%;
    padding: 10px 0 10px 18px;
    border: 0;
    border-top: 1px solid rgb(241 234 217 / 0.08);
    background: none;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }

  .tick b {
    display: block;
    font-size: 18px;
    font-weight: 400;
    color: var(--ink);
  }

  .tick span {
    display: block;
    font-size: 15px;
    font-style: italic;
    line-height: 1.4;
    color: var(--ink-3);
  }

  .tick::before {
    position: absolute;
    top: 19px;
    left: 0;
    width: 7px;
    height: 7px;
    border: 1px solid var(--ink-4);
    border-radius: 50%;
    content: '';
  }

  .tick[aria-pressed='true'] b {
    color: var(--arc);
  }

  .tick[aria-pressed='true']::before {
    border-color: var(--arc);
    background: var(--arc);
    box-shadow: 0 0 10px rgb(255 226 180 / 0.6);
  }

  .tick[aria-disabled='true'] {
    opacity: 0.45;
    cursor: default;
  }

  .limit {
    min-height: 22px;
    margin: 0 0 30px;
    font-size: 15px;
    font-style: italic;
    color: var(--ink-3);
  }

  .lights {
    margin: -14px 0 8px;
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    color: var(--ink-3);
    text-transform: lowercase;
  }

  .reads {
    margin: 0 0 34px;
    padding: 0;
    list-style: none;
    --mark-fill: var(--arc-soft);
  }

  .reads li {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 3px 0;
    font-size: 16px;
    color: var(--ink-2);
  }

  .field {
    display: block;
    min-width: 0;
    margin: 0 0 30px;
    padding: 0;
    border: 0;
  }

  .line-input {
    width: 100%;
    max-width: 62ch;
    padding: 4px 0;
    border: 0;
    border-bottom: 1px solid var(--ink-3);
    outline: none;
    background: transparent;
    font: italic 420 21px/1.6 var(--face);
    color: var(--ink);
    caret-color: var(--arc);
    transition: border-color 0.25s var(--ease-out);
  }

  .line-input::placeholder {
    color: var(--ink-3);
  }

  .line-input:focus {
    border-color: var(--arc);
  }

  .offer p {
    max-width: 62ch;
    margin: -18px 0 30px;
    font-size: 16px;
    font-style: italic;
    color: var(--ink-2);
  }

  .offer .quiet {
    min-height: 44px;
    font-size: inherit;
    font-style: normal;
    color: var(--ink);
    text-decoration-color: var(--arc-soft);
  }

  .belong {
    margin: 0 0 40px;
    outline: none;
    scroll-margin-top: 24px;
  }

  .voices {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 26px;
  }

  .voice {
    padding: 4px 0;
    border-bottom: 1px solid transparent;
    font-size: 19px;
    color: var(--ink-3);
    cursor: pointer;
  }

  .voice:has(input:checked) {
    border-bottom-color: var(--arc);
    color: var(--ink);
  }

  .voice:has(input:focus-visible) {
    outline: 1px solid var(--arc);
    outline-offset: 4px;
  }

  .take {
    margin: 44px 0 0;
    padding-top: 22px;
    border-top: 1px solid rgb(241 234 217 / 0.1);
  }

  .data-note {
    margin: 6px 0 20px;
    font-size: 16px;
    font-style: italic;
    color: var(--ink-3);
  }

  .take-actions {
    margin-top: 18px;
    display: flex;
    flex-wrap: wrap;
    gap: 14px 26px;
    align-items: center;
  }

  .quiet {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  .quiet:disabled {
    opacity: 0.55;
    cursor: progress;
    text-decoration-color: currentcolor;
  }

  button.quiet {
    font-size: 19px;
    color: var(--ink-2);
  }

  .chats {
    display: flex;
    flex-wrap: wrap;
    gap: 22px;
    font-size: 17px;
    color: var(--ink-2);
  }

  .chats button.quiet {
    font-size: inherit;
  }

  .chats a {
    display: inline-flex;
    gap: 6px;
    align-items: center;
  }

  .copied {
    min-height: 24px;
    margin: 14px 0 0;
    font-size: 16px;
    font-style: italic;
    color: var(--arc-soft);
  }

  .manual {
    width: 100%;
    max-width: 62ch;
    min-height: 160px;
    margin-top: 10px;
    padding: 8px 0;
    border: 0;
    border-bottom: 1px solid var(--ink-3);
    background: transparent;
    font: 380 14px/1.5 var(--face);
    color: var(--ink-2);
  }

  @media (max-width: 859.98px) {
    .ticks {
      grid-template-columns: 1fr;
    }
  }
</style>
