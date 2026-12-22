<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import { CENTER_ORDER, CHANNELS, centerPath, channelPath } from '../../lib/chart/bodygraph-geometry';
import { BRANCHES, GRAHA_SHORT, type PillarName, STEMS } from '../../lib/chart/names';
import { SIGNS, southCell } from '../../lib/chart/rasi-geometry';
import type { ChartLight } from '../../lib/reading/frontis';
import Mark from './Mark.svelte';

/**
 * The three traditions' charts, small, opening a page (the comps' decision 2): the bodygraph with its defined centers
 * and channels, the South Indian chart with its grahas, and the four pillars, each lit where the page's tags fall. On
 * page one they are the reading's key, each name led by its tradition's mark.
 */
type Props = { envelope: ChartEnvelope; light: ChartLight; key: boolean };
let { envelope, light, key }: Props = $props();

const PILLARS: readonly PillarName[] = ['hour', 'day', 'month', 'year'];
const hd = $derived(envelope.humanDesign);
const defined = $derived(new Set(hd.centers.filter((c) => c.state === 'defined').map((c) => c.center)));
/** An unknown birth time leaves some centers uncertain: they are dashed, never drawn as open. */
const uncertain = $derived(new Set(hd.centers.filter((c) => c.state === null).map((c) => c.center)));
const definedChannels = $derived(new Set((hd.channels ?? []).map(([lo, hi]) => `${lo}-${hi}`)));
const lagna = $derived(envelope.jyotish.lagna?.sign ?? null);
const grahasIn = $derived(
  new Map(SIGNS.map((sign) => [sign, envelope.jyotish.grahas.filter((g) => g.sign === sign).map((g) => g.graha)])),
);
</script>

<div class="charts" aria-hidden="true">
  <figure>
    <svg viewBox="96 8 328 548">
      {#each CHANNELS as [lo, hi] (`${lo}-${hi}`)}
        <path
          class="channel"
          class:defined={definedChannels.has(`${lo}-${hi}`)}
          class:lit={light.channels.has(`${lo}-${hi}`)}
          d={channelPath(lo, hi)}
        ></path>
      {/each}
      {#each CENTER_ORDER as center (center)}
        <path
          class="center"
          class:defined={defined.has(center)}
          class:uncertain={uncertain.has(center)}
          class:lit={light.centers.has(center)}
          d={centerPath(center)}
          data-center={center}
        ></path>
      {/each}
    </svg>
    <figcaption>{#if key}<Mark tradition="hd" />{/if}human design</figcaption>
  </figure>
  <figure>
    <svg viewBox="-4 -4 488 488">
      <rect class="frame" x="0" y="0" width="480" height="480"></rect>
      {#each SIGNS as sign (sign)}
        {@const cell = southCell(sign)}
        {@const grahas = grahasIn.get(sign) ?? []}
        <rect class="cell" class:lit={light.signs.has(sign)} x={cell.x} y={cell.y} width="120" height="120" data-sign={sign}></rect>
        {#if sign === lagna}
          <path class="lagna" d={`M${cell.x} ${cell.y + 36} L${cell.x + 36} ${cell.y}`} data-lagna></path>
        {/if}
        {#if light.signs.has(sign)}
          <text class="grahas" x={cell.x + 60} y={cell.y + 72}>{grahas.map((g) => GRAHA_SHORT[g]).join(' ')}</text>
        {:else}
          {#each grahas as graha, i (graha)}
            <circle class="graha" cx={cell.x + 60 + (i - (grahas.length - 1) / 2) * 18} cy={cell.y + 60} r="5"></circle>
          {/each}
        {/if}
      {/each}
    </svg>
    <figcaption>{#if key}<Mark tradition="jy" />{/if}jyotish</figcaption>
  </figure>
  <figure>
    <svg viewBox="-2 -2 166 104">
      {#each PILLARS as name, i (name)}
        {@const p = envelope.bazi.pillars[name]}
        <g class="bz-pillar" class:lit={light.pillars.has(name)} class:unknown={!p} data-pillar={name}>
          <rect x={i * 42} y="0" width="36" height="100" rx="4"></rect>
          {#if p}
            <text x={i * 42 + 18} y="40" lang="zh-Hans">{STEMS[p.stem].han}</text>
            <text x={i * 42 + 18} y="82" lang="zh-Hans">{BRANCHES[p.branch].han}</text>
          {/if}
        </g>
      {/each}
    </svg>
    <figcaption>{#if key}<Mark tradition="bz" />{/if}bazi</figcaption>
  </figure>
</div>

<style>
  .charts {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 24px;
    align-items: end;
    margin: 0 0 30px;
    --mark-fill: var(--arc-soft);
  }

  figure {
    display: grid;
    justify-items: center;
    gap: 10px;
    margin: 0;
  }

  svg {
    display: block;
    width: 100%;
    max-width: 132px;
    height: auto;
    max-height: 132px;
    overflow: visible;
  }

  figcaption {
    display: inline-flex;
    white-space: nowrap;
    gap: 7px;
    align-items: center;
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    color: var(--ink-3);
    text-transform: lowercase;
  }

  .center,
  .cell,
  .frame,
  .bz-pillar rect {
    fill: none;
    stroke: var(--ink-4);
    stroke-width: 1.4px;
    vector-effect: non-scaling-stroke;
  }

  .center.uncertain {
    stroke-dasharray: 3 4;
  }

  .center.defined {
    fill: var(--arc);
    fill-opacity: 0.12;
    stroke: var(--arc-soft);
  }

  .center.lit,
  .cell.lit,
  .bz-pillar.lit rect {
    fill: var(--arc);
    fill-opacity: 0.22;
    stroke: var(--arc);
  }

  .channel {
    fill: none;
    stroke: var(--ink-4);
    stroke-width: 1.4px;
    vector-effect: non-scaling-stroke;
  }

  .channel {
    stroke-opacity: 0.5;
  }

  .channel.defined {
    stroke: var(--arc-soft);
    stroke-opacity: 0.6;
  }

  .channel.lit {
    stroke: var(--arc);
    stroke-opacity: 0.9;
  }

  .lagna {
    stroke: var(--ink-3);
    stroke-width: 1px;
    vector-effect: non-scaling-stroke;
  }

  .graha {
    fill: var(--ink-3);
  }

  .grahas {
    font-size: 34px;
    font-style: italic;
    fill: var(--arc);
    text-anchor: middle;
  }

  .bz-pillar text {
    font-family: var(--face-han);
    font-size: 26px;
    fill: var(--ink-2);
    text-anchor: middle;
  }

  .bz-pillar.lit text {
    fill: var(--arc);
  }

  .bz-pillar.unknown rect {
    stroke-dasharray: 3 4;
  }

  @media (max-width: 859.98px) {
    .charts {
      gap: 14px;
    }

    figcaption {
      gap: 5px;
      font-size: 11px;
      letter-spacing: 0.08em;
    }
  }
</style>
