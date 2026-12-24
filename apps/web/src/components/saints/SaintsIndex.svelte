<script lang="ts">
import { onMount } from 'svelte';
import { HD_BODY_NAMES } from '../../lib/chart/names';
import { MARK_PATHS, MARK_SUN, MARK_VIEW_BOX } from '../../lib/mark';
import type { IndexEntry } from '../../lib/saints-and-sages/index-entries';
import type { Undated } from '../../lib/saints-and-sages/load';
import { blindWords, pronounWords, sharedPronoun } from '../../lib/saints-and-sages/masters';
import { indexSky, signLabels } from '../../lib/saints-and-sages/sky';
import IndexSky from './IndexSky.svelte';
import LivesRuler from './LivesRuler.svelte';

/**
 * The Saints & Sages index (the comps' decisions 1 to 7): each master under the sky he was born under, oldest first, on
 * one zodiac; hovering or focusing an entry draws its reading's constellation and lights its life on the ruler; the
 * masters with no dated birth close the page. The words are in the page's HTML; the skies draw once their width is known.
 */
type Props = { entries: IndexEntry[]; undated: Undated[]; still?: boolean };
let { entries, undated, still = prefersStill() }: Props = $props();

/** How long each sky takes to arrive after the one before it. */
const ARRIVE_STEP_MS = 650;
/** How long an arrived sky's bodies take to come to their places: its constellation waits for them (a deferred minor). */
const SETTLE_MS = 1400;

/** Rendered on the server, where there is no motion to reduce; the browser asks again as the page hydrates. */
function prefersStill(): boolean {
  if (typeof window === 'undefined') return true;
  return new URLSearchParams(location.search).has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
}

let view = $state(0);
let skyWidth = $state(0);
let signsWidth = $state(0);
let lit = $state<string | null>(null);
/** The entry holding the keyboard's focus: it keeps its light when the pointer passes over it and leaves. */
let focused: string | null = null;
let arriving = $state(false);
let arrived = $state.raw<ReadonlySet<string>>(new Set());
/** Skies whose bodies are still gathering to their places, for `SETTLE_MS` after they arrive: their names wait. */
let settling = $state.raw<ReadonlySet<string>>(new Set());
let list = $state<HTMLOListElement | null>(null);
const phone = $derived(view > 0 && view < 860);
const skies = $derived(
  skyWidth > 0
    ? new Map(entries.map((e) => [e.slug, indexSky(e.positions, e.moon, e.cited, { width: skyWidth, phone })]))
    : null,
);
const signs = $derived(signsWidth > 0 ? signLabels(signsWidth, phone) : []);

/** The lede speaks of all the masters together by the pronoun they share, or by none (a deferred minor). */
const blind = $derived(blindWords(sharedPronoun(entries)));

function skyLabel(entry: IndexEntry): string {
  const most = [...entry.cited].sort((a, b) => b.n - a.n).slice(0, 3);
  return `The sky at ${entry.name}'s birth, the Sun lit; ${pronounWords(entry.pronoun).his} reading leans most on ${most.map((c) => HD_BODY_NAMES[c.body as keyof typeof HD_BODY_NAMES]).join(', ')}.`;
}

onMount(() => {
  const timers: ReturnType<typeof setTimeout>[] = [];
  // The skies arrive oldest first: each path draws across, then its bodies come to their places.
  if (!still) {
    arriving = true;
    for (const [i, entry] of entries.entries()) {
      const arrive = (): void => {
        arrived = new Set([...arrived, entry.slug]);
        settling = new Set([...settling, entry.slug]);
        timers.push(setTimeout(() => (settling = new Set([...settling].filter((s) => s !== entry.slug))), SETTLE_MS));
      };
      timers.push(setTimeout(arrive, 250 + i * ARRIVE_STEP_MS));
    }
    timers.push(setTimeout(() => (arriving = false), 250 + entries.length * ARRIVE_STEP_MS + 1800));
  } else {
    arrived = new Set(entries.map((e) => e.slug));
  }
  // A screen with no hover lights the entry nearest its middle as the visitor scrolls.
  let seen: IntersectionObserver | null = null;
  if (!matchMedia('(hover: hover)').matches && list) {
    seen = new IntersectionObserver(
      (items) => {
        for (const item of items) if (item.isIntersecting) lit = (item.target as HTMLElement).dataset['slug'] ?? null;
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    for (const li of list.querySelectorAll('.entry')) seen.observe(li);
  }
  return () => {
    for (const t of timers) clearTimeout(t);
    seen?.disconnect();
  };
});
</script>

<svelte:window bind:innerWidth={view} />

<header class="head">
  <a class="brand" href="/" aria-label="yuhd, home">
    <svg viewBox={MARK_VIEW_BOX} fill="none" aria-hidden="true">
      <g stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
        <path d={MARK_PATHS.loop}></path>
        <path d={MARK_PATHS.meridian}></path>
      </g>
      <circle cx={MARK_SUN.cx} cy={MARK_SUN.cy} r="6.5" fill="var(--ember)"></circle>
    </svg>yuhd
  </a>
  <nav aria-label="Site"><a class="quiet" href="/profiles">Your profiles</a></nav>
</header>

<main class="index" id="saints" class:arriving>
  <div class="intro">
    <div>
      <h1>Saints &amp; Sages</h1>
      <p class="lede">
        Readings of masters from the <a class="quiet" href="https://walktalkmeditate.com/saints-and-sages">Saints &amp; Sages</a>
        series, each written blind from {blind.sky}. The model was given {blind.given}.
      </p>
    </div>
    <LivesRuler lives={entries.map((e) => ({ slug: e.slug, name: e.name, born: e.born, died: e.died }))} {lit} {phone} />
  </div>

  <div class="signs" aria-hidden="true" bind:clientWidth={signsWidth}>
    {#if signsWidth > 0}
      <!-- Drawn as SVG text, placed by its x: the site's policy allows no style attribute to place a word. -->
      <svg viewBox={`0 0 ${signsWidth} 22`}>
        {#each signs as sign (sign.text)}<text x={sign.x} y="14">{sign.text}</text>{/each}
      </svg>
    {/if}
  </div>

  <ol class="entries" bind:this={list}>
    {#each entries as entry, i (entry.slug)}
      {@const sky = skies?.get(entry.slug)}
      <li
        class="entry"
        class:lit={lit === entry.slug}
        class:arrived={arrived.has(entry.slug)}
        class:settling={settling.has(entry.slug)}
        data-slug={entry.slug}
      >
        <a
          href={`/saints-and-sages/${entry.slug}`}
          onmouseenter={() => (lit = entry.slug)}
          onmouseleave={() => (lit = focused)}
          onfocus={() => {
            focused = entry.slug;
            lit = entry.slug;
          }}
          onblur={() => {
            focused = null;
            lit = null;
          }}
        >
          {#if i === 0}<span class="measure" bind:clientWidth={skyWidth}></span>{/if}
          {#if sky}<IndexSky {sky} label={skyLabel(entry)} />{:else}<span class="sky-room"></span>{/if}
          <span class="text">
            <span class="who">
              <b>{entry.name}</b>
              <span class="dates">{entry.born} – {entry.died} · {entry.count.total} marks, {entry.count.found === entry.count.total
                  ? 'all'
                  : entry.count.found} in {pronounWords(entry.pronoun).his} chart</span>
            </span>
            <span class="what">
              <span class="title">{entry.title}</span>
              <span class="opening">{entry.opening}</span>
            </span>
          </span>
        </a>
      </li>
    {/each}
  </ol>

  <section class="undated" aria-labelledby="undated-title">
    <h2 id="undated-title">Also in the series</h2>
    <ul>
      {#each undated as master (master.name)}
        <li>
          <svg class="no-sky" viewBox="0 0 1000 22" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 14 C 250 4, 500 4, 750 12 S 1000 16, 1000 14"></path>
          </svg>
          <b>{master.name}</b>
          <p>
            {master.era}. No dated birth, so there is no sky to read.
            <a class="quiet" href={master.episode}>{pronounWords(master.pronoun).His} episode<span class="visually-hidden"> ({master.name})</span></a>
          </p>
        </li>
      {/each}
    </ul>
  </section>
</main>

<style>
  .head {
    display: flex;
    gap: 24px;
    align-items: baseline;
    justify-content: space-between;
    padding: 40px var(--gutter) 0;
  }

  .brand {
    display: inline-flex;
    gap: 8px;
    align-items: center;
    font-size: 24px;
    color: var(--ink);
    text-decoration: none;
  }

  .brand svg {
    width: 24px;
    height: 28px;
  }

  nav {
    font-size: 17px;
    color: var(--ink-2);
  }

  .quiet {
    color: inherit;
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  .index {
    max-width: 1440px;
    margin: 0 auto;
    padding: 28px var(--gutter) 40px;
  }

  .intro {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: var(--column-gap, 56px);
    align-items: end;
  }

  h1 {
    margin: 0;
    font-size: clamp(40px, 4.2vw, 58px);
    font-weight: 300;
    line-height: 1.04;
    letter-spacing: -0.012em;
  }

  .lede {
    max-width: 46ch;
    margin: 16px 0 0;
    font-size: 19px;
    line-height: 1.5;
    color: var(--ink-2);
  }

  /* One zodiac under all three skies: the signs once, along the top of the stack. */
  .signs {
    height: 22px;
    margin: 22px 0 0;
  }

  .signs svg {
    display: block;
    width: 100%;
    height: 22px;
    overflow: visible;
  }

  .signs text {
    font: 520 12px/1 var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
    text-anchor: middle;
    fill: rgb(241 234 217 / 0.5);
  }

  .entries {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .entry {
    border-top: 1px solid rgb(241 234 217 / 0.14);
  }

  .entry a {
    display: block;
    padding: 4px 0 20px;
    color: inherit;
    text-decoration: none;
    outline-offset: 6px;
  }

  .measure {
    display: block;
    width: 100%;
    height: 0;
  }

  .sky-room {
    display: block;
    height: 72px;
  }

  .text {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: var(--column-gap, 56px);
    align-items: baseline;
    margin-top: 2px;
  }

  .who,
  .what {
    display: grid;
    gap: 6px;
  }

  .who b {
    font-size: clamp(30px, 2.6vw, 38px);
    font-weight: 300;
    line-height: 1.1;
    letter-spacing: -0.01em;
  }

  .dates {
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .title {
    font-size: 24px;
    font-weight: 330;
    line-height: 1.3;
  }

  .entry a:hover .title,
  .entry a:focus-visible .title {
    text-decoration: underline;
    text-decoration-color: var(--arc);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.2em;
  }

  .opening {
    font-size: 18px;
    font-style: italic;
    line-height: 1.45;
    color: var(--ink-2);
  }

  /* The masters with no dated birth: a sky that can't be drawn. */
  .undated {
    margin-top: 56px;
    padding-top: 22px;
    border-top: 1px solid rgb(241 234 217 / 0.14);
  }

  .undated h2 {
    margin: 0 0 6px;
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .undated ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .undated li {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 4px var(--column-gap, 56px);
    align-items: baseline;
    padding: 10px 0;
  }

  .no-sky {
    display: block;
    grid-column: 1 / -1;
    width: 100%;
    height: 22px;
    overflow: visible;
  }

  .no-sky path {
    fill: none;
    stroke: var(--ink);
    stroke-opacity: 0.22;
    stroke-dasharray: 2 7;
  }

  .undated b {
    font-size: 26px;
    font-weight: 300;
  }

  .undated p {
    margin: 0;
    font-size: 17px;
    color: var(--ink-2);
  }

  /*
   * The skies arriving (the comps' decision 7): an entry not yet arrived is a dark line; then its path draws across and
   * its bodies gather to their places from around them, each from where its class (g0 to g5, IndexSky) sets it. His
   * constellation waits for his sky, and a body lit before then still takes its light gently.
   */
  .arriving .entry :global(.birth-sky .path) {
    stroke-dasharray: 1 1;
    transition: stroke-dashoffset 1.6s var(--ease-out);
  }

  .arriving .entry:not(.arrived) :global(.birth-sky .path) {
    stroke-dashoffset: 1;
  }

  .arriving .entry :global(.birth-sky) :global(:is(.body, .sun, .sun-ring, .sun-word, .moon, .moon-word)) {
    transition:
      opacity 0.9s var(--ease-out),
      transform 1.4s var(--ease-out),
      fill 0.6s var(--ease-out),
      fill-opacity 0.6s var(--ease-out);
  }

  .arriving .entry:not(.arrived) :global(.birth-sky) :global(:is(.body, .sun, .sun-ring, .sun-word, .moon, .moon-word, .arc, .name)) {
    opacity: 0;
  }

  .arriving .entry:not(.arrived) :global(.birth-sky .arc) {
    stroke-dashoffset: 1;
  }

  /* Lit while its bodies still gather, an entry's constellation waits for them, then draws and names as it would. */
  .entry.settling :global(.birth-sky .arc) {
    opacity: 0;
    stroke-dashoffset: 1;
  }

  .entry.settling :global(.birth-sky .name) {
    fill-opacity: 0;
  }

  .arriving .entry:not(.arrived) :global(.birth-sky .g0) {
    transform: translate(-26px, 14px);
  }

  .arriving .entry:not(.arrived) :global(.birth-sky .g1) {
    transform: translate(18px, -16px);
  }

  .arriving .entry:not(.arrived) :global(.birth-sky .g2) {
    transform: translate(-12px, -18px);
  }

  .arriving .entry:not(.arrived) :global(.birth-sky .g3) {
    transform: translate(28px, 10px);
  }

  .arriving .entry:not(.arrived) :global(.birth-sky .g4) {
    transform: translate(-20px, -8px);
  }

  .arriving .entry:not(.arrived) :global(.birth-sky .g5) {
    transform: translate(10px, 18px);
  }

  @media (max-width: 859.98px) {
    .index {
      padding-top: 32px;
    }

    .intro,
    .text,
    .undated li {
      grid-template-columns: 1fr;
      gap: 14px;
    }

    .sky-room {
      height: 64px;
    }

    .title {
      font-size: 21px;
    }

    .opening {
      font-size: 17px;
    }
  }
</style>
