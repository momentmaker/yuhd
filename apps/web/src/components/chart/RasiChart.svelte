<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import { bodyOfGraha, GRAHA_OF, type SkyBody } from '../../lib/chart/links';
import { GRAHA_NAMES, GRAHA_SHORT } from '../../lib/chart/names';
import {
  type ChartStyle,
  GRAHA_LOOK,
  lagnaSign,
  nakshatraTicks,
  nakshatraTrace,
  northHouses,
  placeGrahas,
  SIGNS,
  southCell,
  VARGA_TITLES,
  type Varga,
} from '../../lib/chart/rasi-geometry';
import { selectBody } from './actions';

type Props = {
  envelope: ChartEnvelope;
  varga: Varga;
  style: ChartStyle;
  selected: SkyBody;
  phone: boolean;
  still: boolean;
  onselect: (body: SkyBody) => void;
};
let { envelope, varga, style, selected, phone, still, onselect }: Props = $props();

const GRID = [120, 240, 360];
const TICKS = nakshatraTicks();
const lagna = $derived(lagnaSign(envelope, varga));
const drawn = $derived<ChartStyle>(style === 'north' && lagna ? 'north' : 'south');
const placed = $derived(placeGrahas(envelope.jyotish.grahas, varga, drawn, lagna, phone));
const litGraha = $derived(GRAHA_OF[selected] ?? null);
const litCell = $derived(drawn === 'south' ? (placed.find((p) => p.graha === litGraha)?.sign ?? null) : null);
const traced = $derived(
  envelope.jyotish.grahas.find((g) => g.graha === litGraha && g.lon !== null)?.lon ??
    envelope.jyotish.grahas.find((g) => g.graha === 'moon')?.lon ??
    null,
);
const houses = $derived(drawn === 'north' ? northHouses(lagna) : []);
</script>

<figure class="fig">
  <svg
    class="rasi"
    class:still
    class:phone
    viewBox="0 0 480 480"
    role="img"
    aria-label="Jyotish chart. The facts list beside it says the same."
  >
    {#if drawn === 'south'}
      <g class="grid">
        <rect x="0.5" y="0.5" width="479" height="479" />
        {#each GRID as v (v)}
          <line x1={v} y1="0" x2={v} y2={v === 240 ? 120 : 480} />
          <line x1={v} y1={v === 240 ? 360 : 0} x2={v} y2="480" />
          <line x1="0" y1={v} x2={v === 240 ? 120 : 480} y2={v} />
          <line x1={v === 240 ? 360 : 0} y1={v} x2="480" y2={v} />
        {/each}
      </g>
      {#if varga === 'd1'}
        <g class="ticks">
          {#each TICKS as t, i (i)}<line x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} />{/each}
        </g>
        {#if traced !== null}<path class="trace" d={nakshatraTrace(traced)} />{/if}
      {/if}
      <text class="center-title" data-thread-part x="240" y="234">{VARGA_TITLES[varga]}</text>
      <text class="center-style" data-thread-part x="240" y="256">south indian</text>
      {#each SIGNS as sign (sign)}
        {@const cell = southCell(sign)}
        {#if sign === litCell}<rect class="lit-cell" x={cell.x + 1} y={cell.y + 1} width="118" height="118" />{/if}
        <text class="sign" data-thread-part x={cell.x + 8} y={cell.y + 17}>{sign}</text>
        {#if sign === lagna}
          <line class="asc-line" x1={cell.x + 112} y1={cell.y + 6} x2={cell.x + 112} y2={cell.y + 114} />
          <text class="asc" data-thread-part x={cell.x + 106} y={cell.y + 112} text-anchor="end">asc</text>
        {/if}
      {/each}
    {:else}
      <g class="grid">
        <rect x="0.5" y="0.5" width="479" height="479" />
        <path d="M0 0 L480 480 M480 0 L0 480 M240 0 L480 240 L240 480 L0 240Z" />
      </g>
      {#each houses as house, i (house.sign)}
        <text class="house" data-thread-part class:first={i === 0} x={house.label.x} y={house.label.y + 4}>{house.number}</text>
      {/each}
      <text class="asc" data-thread-part x="240" y="70" text-anchor="middle">asc</text>
    {/if}
    {#each placed as p (p.graha)}
      {@const on = p.graha === litGraha}
      <g
        class="graha"
        class:on
        class:compact={p.compact}
        data-graha={p.graha}
        data-sign={p.sign}
        style:transform={`translate(${p.x}px, ${p.y}px)`}
        use:selectBody={{ body: bodyOfGraha(p.graha), onselect }}
      >
        {#if on}<circle class="ring" class:breathe={!still} cy="-4" r="8" />{/if}
        <circle
          cy="-4"
          r={GRAHA_LOOK[p.graha].size * (on ? 1.15 : 0.85)}
          fill={GRAHA_LOOK[p.graha].color}
          data-lit={on ? 'jy' : null}
        />
        <text class="graha-name" data-thread-part x="12" y="0">{p.short ? GRAHA_SHORT[p.graha] : GRAHA_NAMES[p.graha]}{p.retrograde ? (p.short ? ' r' : ' (r)') : ''}</text>
      </g>
    {/each}
    {#if style === 'north' && !lagna}
      <text class="note" data-thread-part x="240" y="300">The North Indian chart starts from the ascendant,</text>
      <text class="note" data-thread-part x="240" y="320">which needs an exact birth time.</text>
    {/if}
  </svg>
</figure>

<style>
  .fig {
    margin: 0 auto;
    width: 100%;
    max-width: 540px;
  }

  .rasi {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .grid {
    fill: none;
    stroke: rgb(241 234 217 / 0.34);
  }

  .ticks line {
    stroke: rgb(241 234 217 / 0.4);
  }

  .trace {
    fill: none;
    stroke: var(--arc);
    stroke-width: 2;
  }

  .center-title,
  .center-style,
  .note {
    text-anchor: middle;
  }

  .center-title {
    font-family: var(--face-caps);
    font-size: 12px;
    letter-spacing: 1.8px;
    fill: rgb(241 234 217 / 0.5);
  }

  .center-style {
    font-family: var(--face);
    font-size: 15px;
    font-style: italic;
    fill: rgb(241 234 217 / 0.5);
  }

  .lit-cell {
    fill: rgb(255 226 180 / 0.12);
  }

  .sign {
    font-family: var(--face-caps);
    font-size: 10.5px;
    letter-spacing: 1.2px;
    fill: rgb(241 234 217 / 0.45);
  }

  .phone .sign {
    font-size: 13px;
  }

  .asc-line {
    stroke: var(--arc);
    stroke-opacity: 0.8;
  }

  .asc {
    font-family: var(--face-caps);
    font-size: 10.5px;
    letter-spacing: 1.2px;
    fill: rgb(255 226 180 / 0.8);
  }

  .house {
    font-family: var(--face);
    font-size: 12px;
    text-anchor: middle;
    fill: rgb(241 234 217 / 0.45);
  }

  .house.first {
    fill: rgb(255 226 180 / 0.85);
  }

  .graha {
    cursor: pointer;
    transition: transform 0.6s var(--ease-out);
  }

  .still .graha {
    transition: none;
  }

  .ring {
    fill: none;
    stroke: var(--arc);
    stroke-width: 1.2;
  }

  .breathe {
    animation: chart-breathe 4.8s ease-in-out infinite;
  }

  :global(.paused) .breathe {
    animation-play-state: paused;
  }

  .graha-name {
    font-family: var(--face);
    font-size: 14.5px;
    font-style: italic;
    fill: rgb(241 234 217 / 0.82);
  }

  .phone .graha-name {
    font-size: 18px;
  }

  .graha.compact .graha-name {
    font-size: 12px;
  }

  .phone .graha.compact .graha-name {
    font-size: 14px;
  }

  .graha.on .graha-name {
    fill: var(--arc);
  }

  .note {
    font-family: var(--face);
    font-size: 14px;
    font-style: italic;
    fill: rgb(241 234 217 / 0.7);
  }

  @media (prefers-reduced-motion: reduce) {
    .graha {
      transition: none;
    }

    .breathe {
      animation: none;
    }
  }
</style>
