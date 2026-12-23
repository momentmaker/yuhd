<script lang="ts">
import { tick, untrack } from 'svelte';
import { bodyOfId, type SkyBody } from '../../lib/chart/links';
import { citedBodies, type Point } from '../../lib/reading/band';
import { bookOf } from '../../lib/reading/book';
import type { Place } from '../../lib/reading/notes';
import type { ReadingRecord } from '../../lib/reading/record';
import { type CheckedPaste, citationSummary, readingLine } from '../../lib/reading/session';
import { FLIGHT_MS, homesInView, type Mote, moteAt, motesFrom } from '../../lib/reading/stardust';
import Prose from './Prose.svelte';
import Stardust from './Stardust.svelte';

/**
 * Bring the reading back (spec §3.4): paste it, choose the prompt it answers when several wait, check it here, then
 * keep it. Nothing is sent anywhere. Keep it is the page's one Ember while a checked reading waits.
 */
type Props = {
  /** The profile's waiting prompts, newest first. */
  waiting: readonly ReadingRecord[];
  /** Checks a paste against what the prompt it answers was made from; null: the chart and year as they are now. */
  check: (text: string, answering: ReadingRecord | null) => CheckedPaste;
  place: (id: string) => Place;
  href: (id: string) => string;
  onkeep: (text: string, answering: ReadingRecord | null) => Promise<void>;
  /** Whether a checked reading now waits to be kept. */
  onchecked?: (waiting: boolean, bodies: readonly SkyBody[]) => void;
  /** Where each body sits on the sky band, for a checked reading's tags to fly home to; none until the sky is placed. */
  homes?: ReadonlyMap<SkyBody, Point> | null;
  still?: boolean;
};
let { waiting, check, place, href, onkeep, onchecked = () => {}, homes = null, still = false }: Props = $props();
const uid = $props.id();
const NONE = 'none';

let text = $state('');
let chosen = $state<string | null>(null);
let checked = $state.raw<CheckedPaste | null>(null);
let keeping = $state(false);
let checkedBox = $state<HTMLElement | null>(null);
let flight = $state.raw<Mote[] | null>(null);

/** The newest waiting prompt answers the reading unless the visitor picks another, or none. */
const answeringId = $derived(chosen ?? waiting[0]?.id ?? NONE);
const answering = $derived(waiting.find((w) => w.id === answeringId) ?? null);
const summary = $derived(checked?.ok ? citationSummary(checked.count) : null);
const preview = $derived(checked?.ok ? (bookOf(checked.blocks).pages[0]?.blocks ?? []) : []);

const copiedAt = (record: ReadingRecord): string =>
  new Date(record.createdAt).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' });

// A newer prompt copied after a check changes the prompt the paste answers: the check no longer holds.
$effect(() => {
  void answeringId;
  untrack(changed);
});

function checkIt(): void {
  checked = check(text, answering);
  onchecked(checked.ok, checked.ok ? citedBodies(checked.blocks) : []);
  if (checked.ok && homes && !still) void flyHome();
}

/**
 * Each checked tag flies home as dust: a found one to its bodies on the band, the rest near its mark. The page lights
 * the checked reading's bodies first, so the band is gliding to them as the dust flies to where they will be.
 */
async function flyHome(): Promise<void> {
  await tick();
  const to = homes;
  if (!to) return;
  const marks = [...(checkedBox?.querySelectorAll('.pt') ?? [])];
  flight = marks.flatMap((mark, i) => {
    const box = mark.getBoundingClientRect();
    const found = mark.getAttribute('data-status') === 'found';
    const bodies = found ? (mark.getAttribute('data-ids')?.split(' ') ?? []).map(bodyOfId) : [];
    const ends = homesInView(
      [...new Set(bodies)].flatMap((body) => (body ? (to.get(body) ?? []) : [])),
      innerWidth,
    );
    return motesFrom({ x: box.left + box.width / 2, y: box.top + box.height / 2 }, ends, found, i + 1);
  });
}

function changed(): void {
  if (!checked) return;
  checked = null;
  onchecked(false, []);
}

async function keep(): Promise<void> {
  keeping = true;
  try {
    await onkeep(text, answering);
    text = '';
    checked = null;
    onchecked(false, []);
  } finally {
    keeping = false;
  }
}

function again(): void {
  text = '';
  changed();
}
</script>

<section class="take" aria-labelledby="{uid}-back">
  <p class="label" id="{uid}-back">Bring the reading back</p>
  <p class="data-note">It is checked here, against your chart. Nothing is sent anywhere.</p>
  {#if waiting.length > 1}
    <fieldset class="answering">
      <legend>Which prompt does it answer?</legend>
      {#each waiting as record (record.id)}
        {@const line = readingLine(record)}
        <label
          ><input
            type="radio"
            name="{uid}-which"
            value={record.id}
            checked={answeringId === record.id}
            onchange={() => {
              chosen = record.id;
              changed();
            }}
          />{line.what}<span>, copied {copiedAt(record)}</span></label
        >
      {/each}
      <label
        ><input
          type="radio"
          name="{uid}-which"
          value={NONE}
          checked={answeringId === NONE}
          onchange={() => {
            chosen = NONE;
            changed();
          }}
        />None of these</label
      >
    </fieldset>
  {/if}
  <textarea
    class="paste"
    aria-label="The reading, pasted"
    placeholder="Paste the reading here to check it and keep it."
    bind:value={text}
    oninput={changed}
  ></textarea>
  <p class="check"><button type="button" class="quiet" onclick={checkIt}>Check it</button></p>
  {#if checked && !checked.ok}
    <p class="problem" role="alert">{checked.problem}</p>
  {:else if checked?.ok && summary}
    <div class="checked" bind:this={checkedBox}>
      <p class="summary" role="status">
        {summary.total} · <b>{summary.found}</b>{#if summary.missing}{' · '}<em>{summary.missing}</em>{/if}{#if summary.unreadable}{' · '}<em
            >{summary.unreadable}</em
          >{/if}
      </p>
      <Prose blocks={preview} facts={checked.facts} {place} {href} />
      <div class="paste-actions">
        <button type="button" class="go" disabled={keeping} onclick={() => void keep()}>Keep it</button>
        <button type="button" class="quiet" onclick={again}>Paste again</button>
      </div>
    </div>
  {/if}
</section>

{#if flight}
  {@const motes = flight}
  <Stardust frame={(t) => motes.map((mote) => moteAt(mote, t / FLIGHT_MS))} duration={FLIGHT_MS} onend={() => (flight = null)} />
{/if}

<style>
  .take {
    margin: 44px 0 0;
    padding-top: 22px;
    border-top: 1px solid rgb(241 234 217 / 0.1);
  }

  .label,
  legend {
    margin: 0;
    padding: 0;
    font: 600 15px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  .data-note {
    margin: 6px 0 20px;
    font-size: 16px;
    font-style: italic;
    color: var(--ink-3);
  }

  .answering {
    display: grid;
    gap: 6px;
    margin: 0 0 22px;
    padding: 0;
    border: 0;
  }

  .answering legend {
    margin-bottom: 8px;
  }

  .answering label {
    display: flex;
    gap: 10px;
    align-items: baseline;
    font-size: 17px;
    color: var(--ink-2);
    cursor: pointer;
  }

  .answering span {
    font-style: italic;
    color: var(--ink-3);
  }

  .answering input {
    accent-color: var(--arc);
  }

  .paste {
    width: 100%;
    max-width: 62ch;
    min-height: 132px;
    padding: 8px 0;
    border: 0;
    border-bottom: 1px solid var(--ink-3);
    outline: none;
    background: transparent;
    font: 380 16px/1.55 var(--face);
    color: var(--ink-2);
    caret-color: var(--arc);
    resize: vertical;
  }

  .paste:focus {
    border-color: var(--arc);
  }

  .check {
    margin: 12px 0 0;
  }

  .quiet {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 19px;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  .problem {
    margin: 14px 0 0;
    font-size: 16px;
    font-style: italic;
    color: var(--error);
  }

  .checked {
    margin-top: 26px;
  }

  .summary {
    margin: 18px 0;
    font: 520 14px/1.4 var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  .summary b {
    font-weight: 600;
    color: var(--arc);
  }

  .summary em {
    font-style: normal;
    color: var(--error);
  }

  .paste-actions {
    margin-top: 18px;
    display: flex;
    flex-wrap: wrap;
    gap: 14px 26px;
    align-items: center;
  }
</style>
