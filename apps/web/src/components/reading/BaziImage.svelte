<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import { BRANCHES, type PillarName, STEMS, TEN_GOD_NAMES } from '../../lib/chart/names';

/**
 * The BaZi chart for the download's image (spec §3.3): the four pillars as the chart page draws them, hour to year,
 * the day master's named and lit, each with its characters, their sounds, its element and animal and hidden stems.
 * The chart page's figure is HTML, which an image can't carry, so this draws the same pillars in SVG.
 */
type Props = { envelope: ChartEnvelope };
let { envelope }: Props = $props();

const ORDER: readonly PillarName[] = ['hour', 'day', 'month', 'year'];
const x = (i: number): number => 40 + i * 150;
</script>

<svg viewBox="0 0 640 360" width="640" height="360" role="img" aria-label="The four pillars">
  {#each ORDER as name, i (name)}
    {@const p = envelope.bazi.pillars[name]}
    <g data-pillar={name}>
      <rect class="frame" class:master={name === 'day'} class:unknown={!p} x={x(i)} y="20" width="130" height="320" rx="4"></rect>
      <text class="col" x={x(i) + 65} y="52">{name}</text>
      {#if p}
        <text class="god" x={x(i) + 65} y="80">
          {name === 'day' ? 'day master' : p.tenGod ? TEN_GOD_NAMES[p.tenGod].english.toLowerCase() : ''}
        </text>
        <text class="hanzi" class:master={name === 'day'} x={x(i) + 65} y="150" lang="zh-Hans">{STEMS[p.stem].han}</text>
        <text class="hanzi" x={x(i) + 65} y="215" lang="zh-Hans">{BRANCHES[p.branch].han}</text>
        <text class="gloss" x={x(i) + 65} y="258">{STEMS[p.stem].pinyin} {BRANCHES[p.branch].pinyin}</text>
        <text class="gloss" x={x(i) + 65} y="282">{p.element} · {BRANCHES[p.branch].animal.toLowerCase()}</text>
        <text class="hidden-stems" x={x(i) + 65} y="318" lang="zh-Hans">{p.hidden.map((h) => STEMS[h.stem].han).join(' ')}</text>
      {:else}
        <text class="needs"><tspan x={x(i) + 65} y="170">needs an exact</tspan>{' '}<tspan x={x(i) + 65} y="192">birth time</tspan></text>
      {/if}
    </g>
  {/each}
</svg>

<style>
  svg {
    display: block;
  }

  .frame {
    fill: none;
    stroke: var(--ink-4);
    stroke-width: 1px;
  }

  .frame.master {
    fill: var(--arc);
    fill-opacity: 0.05;
    stroke: var(--arc);
    stroke-opacity: 0.6;
  }

  .frame.unknown {
    stroke-dasharray: 3 4;
  }

  text {
    text-anchor: middle;
  }

  .col {
    font-family: var(--face-caps);
    font-size: 14px;
    letter-spacing: 0.14em;
    fill: var(--ink-3);
  }

  .god,
  .needs {
    font-family: var(--face);
    font-size: 15px;
    font-style: italic;
    fill: var(--ink-2);
  }

  .hanzi {
    font-family: var(--face-han);
    font-size: 52px;
    font-weight: 500;
    fill: var(--ink);
  }

  .hanzi.master {
    fill: var(--arc);
  }

  .gloss {
    font-family: var(--face);
    font-size: 15px;
    fill: var(--ink-2);
  }

  .hidden-stems {
    font-family: var(--face-han);
    font-size: 18px;
    fill: var(--ink-3);
  }
</style>
