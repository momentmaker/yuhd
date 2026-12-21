<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import type { SkyBody } from '../../lib/chart/links';
import { BRANCHES, ELEMENTS, type PillarName, STEMS, TEN_GOD_NAMES } from '../../lib/chart/names';
import { periodHolding, startYearSpan } from '../../lib/chart/periods';

type Props = { envelope: ChartEnvelope; selected: SkyBody; now: Date };
let { envelope, selected, now }: Props = $props();
// Ids of its own, so two figures on one page never draw from each other's defs.
const uid = $props.id();

const ORDER: readonly PillarName[] = ['hour', 'day', 'month', 'year'];

/** Where the tick years sit under the line, and how far the second row of a window's two-year labels drops. */
const YEAR_Y = 88;
const YEAR_ROW_STEP = 19;

/** A tick's years, from the facts list's own span: "1998", or for a window's start across a new year "1997–98". */
function tickYears(span: { from: number; to: number }): string {
  if (span.from === span.to) return `${span.from}`;
  const sameCentury = Math.floor(span.from / 100) === Math.floor(span.to / 100);
  return `${span.from}–${sameCentury ? `${span.to}`.slice(-2) : span.to}`;
}

const bz = $derived(envelope.bazi);
const sunLit = $derived(selected === 'sun' && bz.pillars.month !== null);
const balance = $derived(bz.balance);
const heaviest = $derived(balance ? Math.max(...ELEMENTS.map((e) => balance.weights[e])) : 0);
const elements = $derived(
  balance
    ? ELEMENTS.map((element, i) => {
        const weight = balance.weights[element];
        const k = heaviest > 0 ? weight / heaviest : 0;
        return { element, weight, k, x: 44 + i * 88, favorable: element === balance.favorable };
      })
    : [],
);
const luck = $derived.by(() => {
  const pillars = bz.luck?.pillars ?? [];
  const last = pillars.at(-1);
  if (!last) return null;
  const time = envelope.input.time;
  const born = Date.parse(time.known ? time.utc : time.windowStartUtc);
  const end = Date.parse(last.endUtc);
  const x = (ms: number): number => 14 + ((ms - born) / (end - born)) * 400;
  const today = now.getTime();
  // Counted in milliseconds, as the now strip counts; a window lights none while today depends on the birth time.
  const holding = periodHolding(pillars, today);
  // Two years to a tick are wider than a decade on the line, so a window's labels alternate between two rows.
  const staggered = pillars.some((p) => {
    const span = startYearSpan(p);
    return span.from !== span.to;
  });
  const nowY = YEAR_Y + (staggered ? YEAR_ROW_STEP : 0) + 18;
  return {
    nowY,
    height: nowY + 4,
    from: x(born),
    to: x(end),
    now: today >= born && today <= end ? x(today) : null,
    pillars: pillars.map((p, i) => {
      const a = Date.parse(p.startUtc);
      const b = Date.parse(p.endUtc);
      const span = startYearSpan(p);
      return {
        key: p.startUtc,
        han: `${STEMS[p.stem].han}${BRANCHES[p.branch].han}`,
        start: x(a),
        middle: (x(a) + x(b)) / 2,
        end: x(b),
        year: tickYears(span),
        row: staggered ? i % 2 : 0,
        on: p === holding,
      };
    }),
  };
});
</script>

<figure class="fig">
  <div class="bz-pillars">
    {#each ORDER as name (name)}
      {@const p = bz.pillars[name]}
      {@const lit = name === 'month' && sunLit}
      <div
        class="bz-pillar"
        class:master={name === 'day'}
        class:on={lit}
        data-pillar={name}
        data-gather-box
        data-lit={lit ? 'bz' : null}
        data-lit-edge={lit ? 'top' : null}
      >
        <div class="col">{name}</div>
        {#if p}
          <div class="god">{name === 'day' ? 'day master' : p.tenGod ? TEN_GOD_NAMES[p.tenGod].english.toLowerCase() : ''}</div>
          <div class="hz" lang="zh-Hans">{STEMS[p.stem].han}<br />{BRANCHES[p.branch].han}</div>
          <div class="gl">
            {STEMS[p.stem].pinyin} {BRANCHES[p.branch].pinyin}<br />{p.element} · {BRANCHES[p.branch].animal.toLowerCase()}
          </div>
          <div class="hidden" lang="zh-Hans">
            {#each p.hidden as h (h.stem)}<span>{STEMS[h.stem].han}</span>{/each}
          </div>
        {:else}
          <div class="hz needs">needs an exact birth time</div>
        {/if}
      </div>
    {/each}
  </div>
  {#if balance}
    <svg class="balance" viewBox="0 0 440 124" role="img" aria-label="Element balance">
      <defs>
        <radialGradient id="{uid}-element">
          <stop offset="0" stop-color="#ffe2b4" stop-opacity="0.9" />
          <stop offset="0.35" stop-color="#ffe2b4" stop-opacity="0.35" />
          <stop offset="1" stop-color="#ffe2b4" stop-opacity="0" />
        </radialGradient>
      </defs>
      <text class="caption" x="0" y="12">element balance</text>
      {#each elements as e (e.element)}
        {#if e.weight === 0}
          <circle class="empty" cx={e.x} cy="58" r="6" />
        {:else}
          <circle cx={e.x} cy="58" r={10 + e.k * 22} fill="url(#{uid}-element)" opacity={0.4 + e.k * 0.6} />
          <circle cx={e.x} cy="58" r={2 + e.k * 2.5} fill="#fff4dc" />
        {/if}
        <text class="weight" x={e.x} y="102">{e.element} {e.weight}</text>
        {#if e.favorable}<text class="favorable" x={e.x} y="118">favorable</text>{/if}
      {/each}
    </svg>
  {/if}
  {#if luck}
    <svg class="luck" viewBox="0 0 440 {luck.height}" role="img" aria-label="Luck pillars">
      <text class="caption" x="0" y="12">luck pillars</text>
      <line class="track" x1={luck.from} y1="64" x2={luck.to} y2="64" />
      {#each luck.pillars as p (p.key)}
        <line class="tick" x1={p.start} y1="58" x2={p.start} y2="70" />
        {#if p.on}<line class="now-span" x1={p.start} y1="64" x2={p.end} y2="64" />{/if}
        <text class="luck-han" class:on={p.on} x={p.middle} y="48" lang="zh-Hans">{p.han}</text>
        <text class="year" x={p.start} y={YEAR_Y + p.row * YEAR_ROW_STEP}>{p.year}</text>
      {/each}
      {#if luck.now !== null}
        <circle cx={luck.now} cy="64" r="4" fill="#ffe2b4" />
        <text class="bz-now" x={luck.now} y={luck.nowY}>now</text>
      {/if}
    </svg>
  {/if}
</figure>

<style>
  .fig {
    margin: 0 auto;
    width: 100%;
    max-width: 540px;
  }

  .bz-pillars {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
  }

  .bz-pillar {
    border: 1px solid var(--ink-4);
    border-radius: 4px;
    padding: 16px 6px 14px;
    text-align: center;
    transition:
      border-color 0.4s var(--ease-out),
      background 0.4s var(--ease-out);
  }

  .bz-pillar.master {
    border-color: rgb(255 226 180 / 0.6);
    background: rgb(255 226 180 / 0.05);
  }

  .bz-pillar.on {
    border-color: var(--arc);
    background: rgb(255 226 180 / 0.1);
    box-shadow: 0 0 28px -8px rgb(255 226 180 / 0.45);
  }

  .col {
    font-family: var(--face-caps);
    font-size: 13px;
    font-weight: 520;
    letter-spacing: 0.14em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .god {
    min-height: 1.3em;
    margin-top: 4px;
    font-size: 14px;
    color: var(--ink-3);
  }

  .hz {
    margin-top: 4px;
    font-family: var(--face-han);
    font-size: clamp(34px, 3.4vw, 46px);
    font-weight: 500;
    line-height: 1.12;
  }

  .hz.needs {
    padding: 22px 0;
    font-family: var(--face);
    font-size: 17px;
    font-style: italic;
    line-height: 1.5;
    color: var(--ink-3);
  }

  .gl {
    margin-top: 6px;
    font-size: 15px;
    line-height: 1.3;
    color: var(--ink-2);
  }

  .hidden {
    display: flex;
    justify-content: center;
    gap: 8px;
    margin-top: 10px;
    font-family: var(--face-han);
    font-size: 17px;
    color: var(--ink-3);
  }

  .hidden span::before {
    content: '';
    display: inline-block;
    width: 3px;
    height: 3px;
    margin-right: 3px;
    border-radius: 50%;
    background: currentColor;
    vertical-align: middle;
  }

  .balance,
  .luck {
    display: block;
    width: 100%;
    height: auto;
    margin-top: 34px;
    overflow: visible;
  }

  .caption {
    font-family: var(--face-caps);
    font-size: 12px;
    letter-spacing: 1.8px;
    fill: var(--ink-3);
  }

  .empty {
    fill: none;
    stroke: rgb(241 234 217 / 0.4);
    stroke-dasharray: 2 2.5;
  }

  .weight,
  .favorable,
  .luck-han,
  .year,
  .bz-now {
    text-anchor: middle;
  }

  .weight {
    font-family: var(--face);
    font-size: 15px;
    fill: rgb(241 234 217 / 0.82);
  }

  .favorable,
  .bz-now {
    font-family: var(--face-caps);
    font-size: 11px;
    letter-spacing: 1.4px;
    fill: rgb(255 226 180 / 0.8);
  }

  .track {
    stroke: var(--ink-4);
  }

  .tick {
    stroke: rgb(241 234 217 / 0.45);
  }

  .now-span {
    stroke: var(--arc);
    stroke-width: 2;
  }

  .luck-han {
    font-family: var(--face-han);
    font-size: 15px;
    fill: rgb(241 234 217 / 0.7);
  }

  .luck-han.on {
    fill: var(--arc);
  }

  .year {
    font-family: var(--face);
    font-size: 11.5px;
    fill: rgb(241 234 217 / 0.5);
  }

</style>
