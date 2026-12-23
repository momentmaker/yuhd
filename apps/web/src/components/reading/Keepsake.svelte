<script lang="ts">
import type { BookPage } from '../../lib/reading/book';
import type { Constellation } from '../../lib/reading/constellation';
import { type Gathered, gather, type Mark as MarkNode } from '../../lib/reading/gather';
import type { Inline } from '../../lib/reading/markdown';
import { type PromptFact, TRADITION_NAMES } from '../../lib/reading/notes';
import { QUESTIONS_TITLE } from '../../lib/reading/own-key/follow-ups';
import Mark from './Mark.svelte';
import ReadingConstellation from './ReadingConstellation.svelte';

/**
 * The printed keepsake (spec §3.6, the comps' decision 8): ink on white, the title and the birth, every page in order,
 * each mark a small numbered mark, and "What it rests on" listing every note. Hidden on screen; when the page prints,
 * it is all that prints.
 */
type Props = {
  title: string;
  /** "A reading of Tokyo test's birth moment, December 30, 1990 in Tokyo, Japan". */
  cover: string;
  kept: string;
  pages: readonly BookPage[];
  facts: ReadonlyMap<string, readonly PromptFact[]>;
  colophon: string;
  /** This device couldn't rebuild the reading's chart, so its tags print as unchecked, never as wrong. */
  unchecked?: boolean;
  /** The reading's constellation, complete and in ink, for the cover (the comps' decision 8). */
  constellation?: Constellation | null;
};
let { title, cover, kept, pages, facts, colophon, unchecked = false, constellation = null }: Props = $props();

type Run = Gathered[];
type Part =
  | { kind: 'text'; tag: 'p' | 'blockquote' | 'h3'; run: Run }
  | { kind: 'list'; ordered: boolean; items: Run[] }
  | { kind: 'rule' };

const rowOf = (id: string): string => {
  const line = facts.get(id)?.[0]?.line;
  return line === undefined ? id : `line:${line}`;
};

/** Every page drawn once, with each mark numbered in reading order: marks naming the same rows share a number. */
const printed = $derived.by(() => {
  const numberOf = new Map<MarkNode, number>();
  const notes: { n: number; mark: MarkNode }[] = [];
  const byKey = new Map<string, number>();
  const visit = (nodes: readonly Gathered[]): void => {
    for (const node of nodes) {
      if (node.kind === 'text') continue;
      if (node.kind !== 'mark') {
        visit(node.children);
        continue;
      }
      const key = node.status === 'found' ? node.ids.map(rowOf).join('|') : `${node.status}:${node.raw}`;
      let n = byKey.get(key);
      if (n === undefined) {
        n = byKey.size + 1;
        byKey.set(key, n);
        notes.push({ n, mark: node });
      }
      numberOf.set(node, n);
    }
  };
  const run = (inline: readonly Inline[]): Run => {
    const gathered = gather(inline, rowOf);
    visit(gathered);
    return gathered;
  };
  const sections = pages.map((page) => ({
    title: page.title,
    parts: page.blocks.map((block): Part => {
      if (block.kind === 'rule') return block;
      if (block.kind === 'list') return { kind: 'list', ordered: block.ordered, items: block.items.map(run) };
      const tag = block.kind === 'quote' ? 'blockquote' : block.kind === 'heading' ? 'h3' : 'p';
      return { kind: 'text', tag, run: run(block.children) };
    }),
  }));
  return { sections, notes, numberOf };
});

const factsOf = (mark: MarkNode): string => mark.ids.map((id) => facts.get(id)?.[0]?.fact ?? id).join('; ');
</script>

{#snippet inline(nodes: Gathered[])}{#each nodes as node, i (i)}{#if node.kind === 'text'}{node.text}{:else if node.kind === 'strong'}<strong>{@render inline(node.children)}</strong>{:else if node.kind === 'em'}<em>{@render inline(node.children)}</em>{:else}<sup class:miss={!unchecked && node.status !== 'found'} class:unchecked><Mark tradition={node.tradition} size={7} />{printed.numberOf.get(node)}</sup>{/if}{/each}{/snippet}

<section class="keepsake" aria-label="The printed keepsake">
  <div class="cover">
    {#if constellation && constellation.stars.length > 0}
      <div class="cover-sky"><ReadingConstellation {constellation} ink /></div>
    {/if}
    <h1>{title}</h1>
    <p>{cover}</p>
    <p>{kept}</p>
  </div>
  {#each printed.sections as section, s (s)}
    <section class="section" class:questions={section.title === QUESTIONS_TITLE}>
      {#if section.title}<h2>{section.title}</h2>{/if}
      {#each section.parts as part, b (b)}
        {#if part.kind === 'rule'}
          <hr />
        {:else if part.kind === 'list'}
          <svelte:element this={part.ordered ? 'ol' : 'ul'}>
            {#each part.items as item, i (i)}<li>{@render inline(item)}</li>{/each}
          </svelte:element>
        {:else}
          <svelte:element this={part.tag}>{@render inline(part.run)}</svelte:element>
        {/if}
      {/each}
    </section>
  {/each}
  <section class="notes">
    <h2>What it rests on</h2>
    <ol>
      {#each printed.notes as { n, mark } (n)}
        <li class:miss={!unchecked && mark.status !== 'found'} class:unchecked>
          <Mark tradition={mark.tradition} size={9} />
          {#if unchecked}
            ⟦{mark.raw}⟧ couldn't be checked on this device
          {:else if mark.status === 'found' && mark.tradition}
            {TRADITION_NAMES[mark.tradition]} · {factsOf(mark)}
          {:else if mark.status === 'not-in-chart'}
            ⟦{mark.raw}⟧ is not in the chart
          {:else}
            ⟦{mark.raw}⟧ is not a citation yuhd can read
          {/if}
        </li>
      {/each}
    </ol>
    <p class="colophon">{colophon} yuhd.com</p>
  </section>
</section>

<style>
  .keepsake {
    display: none;
    --mark-fill: #8a6a3a;
  }

  @media print {
    @page {
      margin: 22mm 20mm;
    }

    :global(html),
    :global(body) {
      background: #fff;
      color: #1b1b1f;
    }

    /* Only the keepsake prints: the page around it, the menu and the notes stay on screen. */
    :global(.reading-screen),
    :global(.foot),
    :global(.skip) {
      display: none !important;
    }

    .keepsake {
      display: block;
      font: 380 11.5pt/1.55 var(--face);
      color: #1b1b1f;
    }
  }

  .cover {
    padding: 40px 0 90px;
    text-align: center;
    break-after: page;
  }

  h1 {
    margin: 0 0 12px;
    font-size: 40px;
    font-weight: 300;
    letter-spacing: -0.01em;
    line-height: 1.05;
  }

  .cover-sky {
    width: 220px;
    margin: 0 auto 28px;
  }

  .cover p {
    margin: 0;
    font-style: italic;
    color: #4a4740;
  }

  h2 {
    margin: 28px 0 10px;
    font: 600 11pt var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: #4a4740;
  }

  .section {
    margin: 0 0 26px;
  }

  /* A reading's questions: each under the day it was asked, in Label Caps (the heading just before a question's quote,
     never an answer's own), the question in its own italic voice, broken where the visitor broke it. */
  .questions h3:has(+ blockquote) {
    margin: 18px 0 4px;
    font: 600 9pt var(--face-caps);
    letter-spacing: 0.14em;
    text-transform: lowercase;
    color: #5d5a52;
  }

  .questions h3 + blockquote {
    white-space: pre-line;
  }

  .section :is(p, li, blockquote) {
    margin: 0 0 12px;
  }

  sup {
    margin-left: 1px;
    font-size: 0.66em;
    color: #8a6a3a;
    white-space: nowrap;
  }

  sup :global(.mk) {
    margin-right: 1px;
  }

  .miss {
    --mark-fill: none;
    --mark-stroke: #9a4a1c;
    color: #9a4a1c;
  }

  .unchecked {
    --mark-fill: none;
    --mark-stroke: #5d5a52;
  }

  .notes {
    break-before: page;
  }

  .notes ol {
    margin: 0;
    padding-left: 22px;
    font-size: 0.92em;
    color: #2e2c28;
  }

  .notes li {
    margin: 0 0 4px;
  }

  .notes li.miss {
    font-style: italic;
  }

  .notes li :global(.mk) {
    margin-right: 6px;
  }

  .colophon {
    margin-top: 30px;
    padding-top: 12px;
    border-top: 1px solid #d8d4cb;
    font-size: 0.9em;
    font-style: italic;
    color: #5d5a52;
  }
</style>
