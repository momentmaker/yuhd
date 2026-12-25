<script lang="ts">
import { meaningFor } from '../../lib/chart/meanings';
import type { Mark as MarkNode } from '../../lib/reading/gather';
import { onGlobe, type Place, type PromptFact, TRADITION_NAMES, whatThisIs } from '../../lib/reading/notes';
import Mark from './Mark.svelte';

/**
 * What a point of light rests on, opened under its sentence (spec §3.5): each fact as the reading's prompt gave it, what
 * that kind of fact is (its 3c meaning when there is one), and a link to it on the chart. A tag not in the chart, one yuhd
 * can't read, and one this device couldn't check each say so instead.
 */
type Props = {
  mark: MarkNode;
  facts: ReadonlyMap<string, readonly PromptFact[]>;
  place: (id: string) => Place;
  href: (id: string) => string;
  unchecked: boolean;
  /** Shows a tag on the page's globe, when the page has one. */
  globe?: (id: string) => void;
};
let { mark, facts, place, href, unchecked, globe }: Props = $props();

const rows = $derived(
  mark.ids.map((id) => ({
    id,
    line: facts.get(id)?.[0] ?? null,
    what: meaningFor(id) ?? whatThisIs(id),
    place: place(id),
  })),
);
const linked = $derived(rows.find((row) => row.place === 'link')?.id ?? null);
const seen = $derived(globe ? (mark.ids.find((id) => onGlobe(id) !== null) ?? null) : null);
const heading = $derived(rows[0]?.line?.section || (mark.tradition ? TRADITION_NAMES[mark.tradition] : ''));
</script>

<div class="fact-note" class:missing={!unchecked && mark.status !== 'found'} class:unchecked role="note">
  {#if unchecked}
    <p class="sys"><Mark tradition={mark.tradition} size={12} />not checked</p>
    <b>⟦{mark.raw}⟧</b>
    <p>This device couldn't rebuild the chart this reading was written for, so this tag can't be checked.</p>
  {:else if mark.status === 'not-in-chart'}
    <p class="sys"><Mark tradition={mark.tradition} size={12} />not in your chart</p>
    <b>⟦{mark.raw}⟧</b>
    <p>Not in your chart. The claim before it may be wrong.</p>
  {:else if mark.status === 'malformed'}
    <p class="sys"><Mark tradition={null} size={12} />not a citation</p>
    <b>⟦{mark.raw}⟧</b>
    <p>Not a citation yuhd can read.</p>
  {:else}
    <p class="sys"><Mark tradition={mark.tradition} size={12} />{heading}</p>
    {#each rows as row, i (row.id)}
      <b>{row.line?.fact ?? row.id}</b>
      {#if row.line?.detail}<p class="detail">{row.line.detail}</p>{/if}
      {#if row.place === 'changed'}<p class="changed">Your chart now reads this differently.</p>{/if}
      {#if row.what && row.what !== rows[i + 1]?.what}<p>{row.what}</p>{/if}
    {/each}
    {#if linked}<a class="quiet" href={href(linked)}>See it on the chart</a>{/if}
    {#if seen}
      <button type="button" class="quiet" onclick={() => globe?.(seen)}
        >{onGlobe(seen)?.kind === 'place' ? 'See the sky from there' : 'See it on the globe'}</button
      >
    {/if}
  {/if}
</div>

<style>
  .fact-note {
    max-width: 62ch;
    margin: -8px 0 26px;
    padding: 12px 18px 14px;
    background: linear-gradient(90deg, rgb(255 226 180 / 0.06), rgb(255 226 180 / 0) 80%);
    animation: note-in 0.45s var(--ease-out);
  }

  .sys {
    display: flex;
    gap: 8px;
    align-items: center;
    margin: 0 0 4px;
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  b {
    display: block;
    font-size: 19px;
    font-weight: 420;
    color: var(--arc);
  }

  b ~ b {
    margin-top: 8px;
  }

  p:not(.sys) {
    margin: 4px 0 6px;
    font-size: 16px;
    line-height: 1.5;
    color: var(--ink-2);
  }

  .detail {
    font-size: 17px;
    color: var(--ink);
  }

  .changed,
  .missing b {
    color: var(--error);
  }

  .missing {
    --mark-fill: none;
    --mark-stroke: var(--error);
  }

  .unchecked {
    --mark-fill: none;
    --mark-stroke: var(--ink-3);
  }

  .unchecked b {
    color: var(--ink-2);
  }

  .quiet {
    display: inline-block;
    margin: 6px 20px 0 0;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    cursor: pointer;
    font-size: 16px;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  @keyframes note-in {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .fact-note {
      animation: none;
    }
  }
</style>
