<script lang="ts">
import { onMount } from 'svelte';
import { type Braid, type BraidBlock, braidOf } from '../../lib/reading/braid';
import { isTradition, type Tradition } from '../../lib/reading/notes';
import Mark from './Mark.svelte';

/**
 * The braid in the gutter beside the open page (the comps' decision 4), measured from the page's own paragraphs: it
 * redraws when the page turns (`redraw`), when the page's height changes (a note opens), and when the fonts load.
 */
type Props = { redraw: unknown; phone: boolean };
let { redraw, phone }: Props = $props();

const BLOCKS = '.leaf .prose :is(p, li, blockquote)';
let svg = $state<SVGSVGElement | null>(null);
let braid = $state.raw<Braid | null>(null);
let frame = 0;

function traditionsIn(block: Element): Tradition[] {
  const named = [...block.querySelectorAll('.pt[data-status="found"] [data-tradition]')].map((mark) =>
    mark.getAttribute('data-tradition'),
  );
  return named.filter((name): name is Tradition => name !== null && isTradition(name));
}

function draw(): void {
  frame = 0;
  const leaf = document.querySelector('.leaf');
  if (!svg || !leaf) {
    braid = null;
    return;
  }
  const top = svg.getBoundingClientRect().top;
  const height = Math.max(0, leaf.getBoundingClientRect().bottom - top);
  const blocks: BraidBlock[] = [...document.querySelectorAll(BLOCKS)].map((block) => {
    const box = block.getBoundingClientRect();
    return { y: box.top - top + box.height / 2, traditions: traditionsIn(block) };
  });
  braid = braidOf(blocks, height, phone);
}

function schedule(): void {
  if (!frame) frame = requestAnimationFrame(draw);
}

onMount(() => {
  const leaf = document.querySelector('.leaf');
  const observer = new ResizeObserver(schedule);
  if (leaf) observer.observe(leaf);
  addEventListener('resize', schedule);
  void document.fonts.ready.then(schedule);
  return () => {
    observer.disconnect();
    removeEventListener('resize', schedule);
    cancelAnimationFrame(frame);
  };
});

$effect(() => {
  void redraw;
  void phone;
  schedule();
});
</script>

<!-- The braid fills its gutter, which is as tall as the page: drawn past it, it never makes the document taller, so a
     page turn's smooth scroll never sees the page's height change under it, which WebKit answers by stopping short. -->
<svg bind:this={svg} class="braid" class:phone width={braid?.width ?? 64} aria-hidden="true">
  {#if braid}
    {#each braid.strands as strand (strand.tradition)}
      <path class="strand" d={strand.d} data-strand={strand.tradition}></path>
      {#if !phone}
        <g transform={`translate(${strand.x - 7} -21)`}><Mark tradition={strand.tradition} /></g>
      {/if}
    {/each}
    {#each braid.knots as knot (knot.y)}
      <circle class="knot" cx={braid.middle} cy={knot.y} r={2 + knot.size * 0.8} data-knot></circle>
      <circle class="ring" cx={braid.middle} cy={knot.y} r={8 + knot.size}></circle>
    {/each}
  {/if}
</svg>

<style>
  .braid {
    display: block;
    height: 100%;
    overflow: visible;
    --mark-fill: var(--arc);
  }

  .strand {
    fill: none;
    stroke: var(--ink);
    stroke-opacity: 0.26;
  }

  .knot {
    fill: var(--arc);
  }

  .ring {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.22;
  }

  @media print {
    .braid {
      display: none;
    }
  }
</style>
