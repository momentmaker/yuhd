<script lang="ts">
import { untrack } from 'svelte';
import { type Gathered, gather, type Mark as MarkNode, markName } from '../../lib/reading/gather';
import type { Block, Inline } from '../../lib/reading/markdown';
import type { Place, PromptFact } from '../../lib/reading/notes';
import FactNote from './FactNote.svelte';
import Mark from './Mark.svelte';

/**
 * A page of a reading, drawn from the Markdown reader's tree, never as HTML (spec §5.2). Each run of tags is one point of
 * light, a button named for what it rests on; touching it opens its facts under its sentence, one note at a time.
 */
type Props = {
  blocks: readonly Block[];
  facts: ReadonlyMap<string, readonly PromptFact[]>;
  place: (id: string) => Place;
  href: (id: string) => string;
  /** Shows a tag on the page's globe, bringing it into view when `go`; only a page that has one passes it. */
  globe?: (id: string, go: boolean) => void;
  /** The reading's IDs couldn't be rebuilt on this device: its tags are drawn, unchecked. */
  unchecked?: boolean;
  /** The reading is still being written: its words so far end with the writing point (own-key comps decision 8). */
  writing?: boolean;
  /** No motion (`?still` or reduced motion): the writing point rests instead of breathing. */
  still?: boolean;
};
let { blocks, facts, place, href, globe, unchecked = false, writing = false, still = false }: Props = $props();

type Run = { nodes: Gathered[]; marks: MarkNode[] };
type Drawn =
  | { kind: 'text'; tag: 'p' | 'blockquote' | 'h3'; run: Run }
  | { kind: 'list'; ordered: boolean; start: number; items: Run[] }
  | { kind: 'rule' };

/** Tags on one line of the prompt name one row of the chart, which a mark names once. */
const rowOf = (id: string): string => {
  const line = facts.get(id)?.[0]?.line;
  return line === undefined ? id : `line:${line}`;
};
const marksIn = (nodes: readonly Gathered[]): MarkNode[] =>
  nodes.flatMap((node) => (node.kind === 'mark' ? [node] : node.kind === 'text' ? [] : marksIn(node.children)));
const runOf = (nodes: readonly Inline[]): Run => {
  const gathered = gather(nodes, rowOf);
  return { nodes: gathered, marks: marksIn(gathered) };
};

const drawn = $derived(
  blocks.map((block): Drawn => {
    if (block.kind === 'rule') return block;
    if (block.kind === 'list') {
      return {
        kind: 'list',
        ordered: block.ordered,
        start: block.ordered ? block.start : 1,
        items: block.items.map(runOf),
      };
    }
    const tag = block.kind === 'quote' ? 'blockquote' : block.kind === 'heading' ? 'h3' : 'p';
    return { kind: 'text', tag, run: runOf(block.children) };
  }),
);

/** The points of light in reading order, to know which have just arrived. */
const points = $derived(
  drawn.flatMap((part) =>
    part.kind === 'text' ? part.run.marks : part.kind === 'list' ? part.items.flatMap((item) => item.marks) : [],
  ),
);
const order = $derived(new Map(points.map((point, i) => [point, i])));
/** While written, the points this page held when it appeared stay as they were; those completed since light up. */
const held = untrack(() => points.length);

let open = $state.raw<MarkNode | null>(null);

/** Opens a mark's note, or closes it; what it names on the page's globe lights as it opens. */
function touch(mark: MarkNode): void {
  open = open === mark ? null : mark;
  if (open && mark.status === 'found') for (const id of mark.ids.slice(0, 1)) globe?.(id, false);
}

const nameOf = (mark: MarkNode): string =>
  unchecked ? `A tag this device can't check: ⟦${mark.raw}⟧` : markName(mark, facts);
</script>

{#snippet inline(nodes: Gathered[])}{#each nodes as node, i (i)}{#if node.kind === 'text'}{node.text}{:else if node.kind === 'strong'}<strong>{@render inline(node.children)}</strong>{:else if node.kind === 'em'}<em>{@render inline(node.children)}</em>{:else}<button type="button" class="pt" class:arriving={writing && !still && (order.get(node) ?? 0) >= held} class:missing={!unchecked && node.status !== 'found'} class:unchecked aria-expanded={open === node} aria-label={nameOf(node)} data-ids={node.ids.join(' ')} data-status={node.status} onclick={() => touch(node)}><Mark tradition={node.tradition} /></button>{#if !unchecked && node.status === 'not-in-chart'}<span class="flag">not in your chart</span>{:else if !unchecked && node.status === 'malformed'}<span class="flag">not a citation yuhd can read</span>{/if}{/if}{/each}{/snippet}

{#snippet note(marks: MarkNode[])}
  {#if open && marks.includes(open)}<FactNote
      mark={open}
      {facts}
      {place}
      {href}
      {unchecked}
      globe={globe && ((id) => globe(id, true))}
    />{/if}
{/snippet}

<div class="prose">
  {#each drawn as part, b (b)}
    {#if part.kind === 'rule'}
      <hr />
    {:else if part.kind === 'list'}
      <svelte:element this={part.ordered ? 'ol' : 'ul'} start={part.ordered ? part.start : undefined}>
        {#each part.items as item, i (i)}<li>{@render inline(item.nodes)}{#if writing && b === drawn.length - 1 && i === part.items.length - 1}<span class="point" class:resting={still} aria-hidden="true"></span>{/if}{@render note(item.marks)}</li>{/each}
      </svelte:element>
    {:else}
      <svelte:element this={part.tag}>{@render inline(part.run.nodes)}{#if writing && b === drawn.length - 1}<span class="point" class:resting={still} aria-hidden="true"></span>{/if}</svelte:element>
      {@render note(part.run.marks)}
    {/if}
  {/each}
</div>

<style>
  .prose :is(p, li, blockquote) {
    max-width: 62ch;
    margin: 0 0 22px;
    font-size: clamp(18px, 1.4vw, 21px);
    line-height: 1.58;
    color: rgb(241 234 217 / 0.88);
  }

  .prose :is(ul, ol) {
    margin: 0 0 22px;
    padding-left: 1.2em;
  }

  .prose li {
    margin-bottom: 10px;
  }

  .prose blockquote {
    font-style: italic;
    color: var(--ink-2);
  }

  .prose h3 {
    margin: 34px 0 14px;
    font-size: clamp(22px, 2vw, 28px);
    font-weight: 300;
    line-height: 1.15;
  }

  .prose hr {
    max-width: 62ch;
    margin: 30px 0;
    border: 0;
    border-top: 1px solid rgb(241 234 217 / 0.1);
  }

  .pt {
    --mark-halo: rgb(255 226 180 / 0.07);
    position: relative;
    display: inline-block;
    width: 18px;
    height: 14px;
    margin: 0 -3px 0 -1px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    vertical-align: middle;
    cursor: pointer;
  }

  /* A wider target than the mark, for a finger. */
  .pt::after {
    position: absolute;
    inset: -12px -6px;
    content: '';
  }

  .pt :global(.mk) {
    position: absolute;
    top: 0;
    left: 2px;
  }

  .pt:hover,
  .pt[aria-expanded='true'] {
    --mark-halo: rgb(255 226 180 / 0.18);
    --mark-fill: var(--arc);
    --mark-glow: drop-shadow(0 0 3px rgb(255 226 180 / 0.75));
  }

  /* A tag this device couldn't check is a quiet ring, never the error color of a tag that is wrong. */
  .pt.unchecked {
    --mark-halo: none;
    --mark-fill: none;
    --mark-stroke: var(--ink-3);
    --mark-glow: none;
  }

  .pt.missing {
    --mark-halo: none;
    --mark-fill: none;
    --mark-stroke: var(--error);
    --mark-glow: none;
  }

  /* The writing point: where the words so far end, breathing while the reading is written. */
  .point {
    display: inline-block;
    width: 7px;
    height: 7px;
    margin-left: 4px;
    border-radius: 50%;
    vertical-align: middle;
    background: var(--arc);
    box-shadow: 0 0 12px 2px rgb(255 226 180 / 0.55);
    animation: breathe 1.6s ease-in-out infinite;
  }

  /* A breath: a swell in and out, never a dip that holds. */
  @keyframes breathe {
    0%,
    100% {
      opacity: 1;
    }

    50% {
      opacity: 0.45;
    }
  }

  .point.resting {
    animation: none;
  }

  /* A mark whose tag has just completed lights as it arrives, then settles to its own light (comps decision 8). */
  .pt.arriving :global(.shape) {
    animation: light 0.9s var(--ease-out) backwards;
  }

  @keyframes light {
    from {
      fill: rgb(255 226 180 / 0);
      filter: drop-shadow(0 0 6px rgb(255 226 180 / 0.9));
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .point,
    .pt.arriving :global(.shape) {
      animation: none;
    }
  }

  .flag {
    margin-left: 4px;
    font-size: 15px;
    font-style: italic;
    color: var(--error);
  }
</style>
