<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import { chapterOf } from '../../lib/reading/time-figures';

/**
 * This chapter's figure (the comps' decision 2): the maha dashas, then the luck pillars, with the ones the reading was
 * written in lit and "you are here" at its moment. Laid out at the page's own width, so its names keep their size.
 */
type Props = { envelope: ChartEnvelope; asOfUtc: string };
let { envelope, asOfUtc }: Props = $props();

let width = $state(660);
const chapter = $derived(chapterOf(envelope, asOfUtc, width));
const lucky = $derived(chapter.lucks.length > 0);
const dashas = $derived(chapter.mahas.length > 0);
/** The luck pillars take the first row when an unknown birth time leaves no dashas. */
const luckY = $derived(dashas ? 116 : 58);
const caption = $derived(dashas && lucky ? 'maha dashas, then luck pillars' : dashas ? 'maha dashas' : 'luck pillars');
</script>

<figure class="chapter" aria-hidden="true" bind:clientWidth={width}>
  <svg {width} height="168" viewBox={`0 0 ${width} 168`}>
    {#if dashas}<line class="line" x1="24" y1="58" x2={width - 24} y2="58"></line>{/if}
    {#each chapter.mahas as maha (maha.from)}
      <line class="tick" x1={maha.from} y1="54" x2={maha.from} y2="62"></line>
      {#if maha.lit}<line class="span" x1={maha.from} y1="58" x2={maha.to} y2="58"></line>{/if}
      {#if maha.named}
        <text class="name" class:lit={maha.lit} x={(maha.from + maha.to) / 2} y="46">{maha.name}</text>
      {/if}
    {/each}
    {#if lucky}
      <line class="line" x1={chapter.lucks[0]?.x ?? 24} y1={luckY} x2={width - 24} y2={luckY}></line>
      {#each chapter.lucks as luck (luck.x)}
        <line class="tick" x1={luck.x} y1={luckY - 4} x2={luck.x} y2={luckY + 4}></line>
        {#if luck.lit}<line class="span" x1={luck.x} y1={luckY} x2={luck.to} y2={luckY}></line>{/if}
        <text class="hanzi" class:lit={luck.lit} x={luck.x + 6} y={luckY + 26} lang="zh-Hans">{luck.han}</text>
      {/each}
    {/if}
    <line class="here" x1={chapter.here} y1="22" x2={chapter.here} y2={dashas && lucky ? 126 : 68}></line>
    {#if dashas}<circle class="dot" cx={chapter.here} cy="58" r="3.4"></circle>{/if}
    {#if lucky}<circle class="dot" cx={chapter.here} cy={luckY} r="3.4"></circle>{/if}
    <text class="name lit" x={chapter.hereLabel} y="14">you are here</text>
  </svg>
  <figcaption>{caption}</figcaption>
</figure>

<style>
  .chapter {
    margin: 0 0 30px;
  }

  svg {
    display: block;
    overflow: visible;
  }

  .line,
  .tick {
    stroke: var(--ink-4);
  }

  .span {
    stroke: var(--arc);
    stroke-opacity: 0.85;
    stroke-width: 1.6;
  }

  .here {
    stroke: var(--arc);
    stroke-opacity: 0.5;
    stroke-dasharray: 2 4;
  }

  .dot {
    fill: var(--arc);
  }

  .name {
    font-size: 13px;
    font-style: italic;
    fill: var(--ink-2);
    text-anchor: middle;
  }

  .hanzi {
    font-family: var(--face-han);
    font-size: 15px;
    fill: var(--ink-3);
  }

  .lit {
    fill: var(--arc);
  }

  figcaption {
    padding-left: 24px;
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    color: var(--ink-3);
    text-transform: lowercase;
  }
</style>
