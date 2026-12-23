<script lang="ts">
import { hanSegments } from '../../lib/chart/han';
import { type YearEvent, yearArc } from '../../lib/reading/time-figures';

/**
 * The year ahead's figure (the comps' decision 2): its dated turns along an arc of twelve months, the ones the page
 * cites lit. Laid out at the page's own width, so a phone names only the cited turns and keeps them at their size.
 */
type Props = { events: readonly YearEvent[]; asOfUtc: string; cited: ReadonlySet<string> };
let { events, asOfUtc, cited }: Props = $props();

let width = $state(660);
const arc = $derived(yearArc(events, asOfUtc, width, cited));
const isHan = (text: string): boolean => hanSegments(text).some((segment) => segment.han);
</script>

<figure class="year" aria-hidden="true" bind:clientWidth={width}>
  <svg {width} height="168" viewBox={`0 0 ${width} 168`}>
    <path class="arc" d={arc.path}></path>
    {#each arc.turns as turn, i (i)}
      <circle class:lit={turn.lit} cx={turn.x} cy={turn.y} r={turn.lit ? 3.4 : 2.2}></circle>
      {#if turn.name}
        <text
          class:lit={turn.lit}
          class:hanzi={isHan(turn.label)}
          lang={isHan(turn.label) ? 'zh-Hans' : undefined}
          x={turn.name.x}
          y={turn.name.above ? turn.y - 14 : turn.y + 24}>{turn.label}</text
        >
      {/if}
    {/each}
    {#each arc.months as month, i (i)}<text class="month" x={month.x} y="160">{month.name}</text>{/each}
  </svg>
</figure>

<style>
  .year {
    margin: 0 0 30px;
  }

  svg {
    display: block;
    overflow: visible;
  }

  .arc {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.42;
  }

  circle {
    fill: var(--ink);
    fill-opacity: 0.55;
  }

  circle.lit {
    fill: var(--arc);
    fill-opacity: 1;
  }

  text {
    font-size: 13px;
    font-style: italic;
    fill: var(--ink-2);
    text-anchor: middle;
  }

  text.hanzi {
    font-family: var(--face-han);
    font-style: normal;
  }

  text.lit {
    fill: var(--arc);
  }

  .month {
    font: 520 11px var(--face-caps);
    letter-spacing: 0.12em;
    fill: var(--ink-3);
  }
</style>
