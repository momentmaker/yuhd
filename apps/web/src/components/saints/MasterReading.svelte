<script lang="ts">
import { onMount, tick } from 'svelte';
import type { SkyBody } from '../../lib/chart/links';
import { startMeanings } from '../../lib/chart/meanings';
import { PHONE_MAX_WIDTH } from '../../lib/chart/sky-view';
import { MARK_PATHS, MARK_SUN, MARK_VIEW_BOX } from '../../lib/mark';
import { bandOf, citedBodies } from '../../lib/reading/band';
import { citationsOf, pageTitles } from '../../lib/reading/book';
import { constellationOf } from '../../lib/reading/constellation';
import { chartLight } from '../../lib/reading/frontis';
import { type Master, type MasterChart, pronounWords } from '../../lib/saints-and-sages/masters';
import { bornLine, masterReading, modelWords } from '../../lib/saints-and-sages/reading';
import Gather from '../chart/Gather.svelte';
import Contents from '../reading/Contents.svelte';
import FrontisBorn from '../reading/FrontisBorn.svelte';
import FrontisChannels from '../reading/FrontisChannels.svelte';
import FrontisCharts from '../reading/FrontisCharts.svelte';
import ReadingBand from '../reading/ReadingBand.svelte';
import ReadingBook from '../reading/ReadingBook.svelte';
import ReadingBraid from '../reading/ReadingBraid.svelte';
import ReadingConstellation from '../reading/ReadingConstellation.svelte';
import ReadingThreads from '../reading/ReadingThreads.svelte';
import AboutReading from './AboutReading.svelte';

/**
 * A master's page (the Saints & Sages comps' decisions 8 to 10): his kept reading in the reading book, read-only, laid
 * out as the reading page lays out a visitor's (the band, the threads, the contents, the braid, the constellation),
 * with his name and dates on the first page and About this reading last. Everything it draws comes from his saved
 * chart and kept reading, so no engine runs; it keeps nothing in the visitor's browser.
 */
type Props = {
  master: Master;
  text: string;
  prompt: string;
  chart: MasterChart;
  still?: boolean;
  /** Starts loading the chart meanings once the page has drawn (3c spec §5); tests pass a stand-in. */
  meanings?: () => void;
};
let { master, text, prompt, chart, still = prefersStill(), meanings = startMeanings }: Props = $props();
/** He or she, his or her, as his data says (a deferred minor: a master who is she needs no code). */
const words = $derived(pronounWords(master.pronoun));

const ABOUT = 'About this reading';
const FIGURE_GATHER_MS = 1100;

/** Rendered on the server, where nothing moves; the browser asks again as the page hydrates. */
function prefersStill(): boolean {
  if (typeof window === 'undefined') return true;
  return new URLSearchParams(location.search).has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const model = $derived(masterReading(master, { text, prompt }, chart));
const lines = $derived(bornLine(master));
const pages = $derived(model.book.pages);
const leanedOn = $derived<SkyBody[]>(model.cited.map((c) => c.body));
let page = $state(0);
let view = $state(0);
let visited = $state.raw<ReadonlySet<number>>(new Set([0]));
let book = $state<ReadingBook | null>(null);

$effect(() => {
  if (!visited.has(page)) visited = new Set([...visited, page]);
});

/** The page's bodies; About this reading lights every body the reading leans on. */
const lit = $derived(page < pages.length ? citedBodies(pages[page]?.blocks ?? []) : leanedOn);
const band = $derived(view > 0 ? bandOf(chart.positions, lit, view) : null);
const constellation = $derived(constellationOf(pages, page, chart.positions));
const starsLine = $derived(
  page >= pages.length
    ? 'Its constellation, complete'
    : `Its constellation: ${constellation.seen} of ${constellation.all} star${constellation.all === 1 ? '' : 's'} so far`,
);
const foundOn = (at: number): string[] =>
  citationsOf(pages[at]?.blocks ?? []).flatMap((c) => (c.status === 'found' ? [c.id] : []));

/** The grade's link: to About this reading, where his dates' sources are, with focus on them. */
async function toDateNote(): Promise<void> {
  await book?.turn(pages.length);
  await tick();
  const note = document.getElementById('date-note');
  note?.scrollIntoView({ block: 'center', behavior: 'instant' });
  note?.focus({ preventScroll: true });
}

// The links to About this reading and the date note name real places: followed before the script has come, or shared,
// their address opens the book where they lead.
onMount(() => {
  meanings();
  if (location.hash === '#about') void book?.turn(pages.length);
  else if (location.hash === '#date-note') void toDateNote();
});
</script>

{#snippet byline()}<p class="byline">{master.name}</p>{/snippet}

{#snippet sub()}
  <p class="born">
    <span
      >{lines.born}
      <a
        class="quiet grade"
        href="#date-note"
        aria-label={`The birth date is ${master.born.grade}: where it comes from`}
        onclick={(event) => {
          event.preventDefault();
          void toDateNote();
        }}>{master.born.grade}</a
      ></span
    >
    <span>{lines.died}</span>
  </p>
  <p class="what">
    A reading of {words.his} birth moment, written by {modelWords(master.reading?.model ?? '')} from {words.his} charts, without {words.his}
    name.
    <a
      class="quiet"
      href="#about"
      onclick={(event) => {
        event.preventDefault();
        void book?.turn(pages.length);
      }}>{ABOUT}</a
    >
  </p>
{/snippet}

{#snippet last()}<AboutReading {master} count={model.count} {prompt} />{/snippet}

{#snippet figure(at: number)}
  {@const shown = model.frontis[at]}
  <!-- Each page's figure gathers from stardust as the page comes in, as on a visitor's reading. -->
  {#if at === pages.length}
    <Gather {still} seed={at + 1} duration={FIGURE_GATHER_MS}>
      <FrontisBorn
        positions={chart.positions}
        lit={leanedOn}
        caption={view < 500 ? `the sky ${words.he} was born under` : `the sky ${words.he} was born under, as the reading drew on it`}
      />
    </Gather>
  {:else if shown}
    <Gather {still} seed={at + 1} duration={FIGURE_GATHER_MS}>
      {#if shown.kind === 'channels'}
        <FrontisChannels envelope={chart.envelope} />
      {:else}
        <FrontisCharts
          envelope={chart.envelope}
          light={chartLight(foundOn(at), chart.envelope)}
          key={shown.kind === 'charts' && shown.key}
        />
      {/if}
    </Gather>
  {/if}
{/snippet}

<svelte:window bind:innerWidth={view} />

<a class="skip" href="#master-page">Skip to the page</a>
<div class="reading-screen">
  <ReadingBand {band} {still} />
  <ReadingThreads homes={band?.homes ?? null} redraw={page} />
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
    <p class="running">{master.name} · {model.title}</p>
    <nav aria-label="Site">
      <a class="quiet" href="/saints-and-sages">Saints &amp; Sages</a>
      <a class="quiet" href="/profiles">Your profiles</a>
    </nav>
  </header>
  <div class="book">
    <Contents
      pages={pageTitles(pages, ABOUT)}
      current={page}
      {visited}
      earlier={[]}
      onMenu={false}
      onturn={(to) => void book?.turn(to)}
      onopen={() => {}}
      onnew={() => {}}
      back={{ href: '/saints-and-sages', label: 'Saints & Sages' }}
    />
    <main class="page" id="master-page" tabindex="-1">
      <div class="gutter"><ReadingBraid redraw={page} phone={view < PHONE_MAX_WIDTH} /></div>
      <ReadingBook
        bind:this={book}
        bind:page
        title={model.title}
        {byline}
        {sub}
        {pages}
        {last}
        lastTitle={ABOUT}
        {figure}
        facts={model.facts}
        place={() => 'here'}
        href={() => ''}
        {still}
      />
    </main>
    {#if constellation.all > 0}
      <aside class="aside" aria-label="The reading's constellation">
        <ReadingConstellation {constellation} />
        <p class="caption">{starsLine}</p>
      </aside>
    {/if}
  </div>
</div>

<style>
  /* The reading screen's frame, as the reading page lays out a visitor's reading (ReadingPage.svelte). */
  .skip {
    position: absolute;
    left: -9999px;
  }

  .skip:focus {
    top: 24px;
    left: var(--gutter);
    z-index: 9;
    color: var(--ink);
  }

  .head {
    position: relative;
    z-index: 3;
    display: flex;
    gap: 24px;
    align-items: baseline;
    padding: 86px var(--gutter) 0;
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

  .running {
    flex: 1;
    margin: 0;
    font-size: 16px;
    font-style: italic;
    text-align: center;
    color: var(--ink-3);
  }

  nav {
    display: flex;
    gap: 26px;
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

  .book {
    display: grid;
    grid-template-columns: 220px minmax(0, 660px);
    column-gap: 92px;
    justify-content: center;
    padding: 64px var(--gutter) 96px;
  }

  .page {
    position: relative;
    min-width: 0;
    outline: none;
  }

  .aside {
    grid-column: 2;
    max-width: 280px;
    margin-top: 32px;
  }

  .caption {
    margin: 8px 0 0;
    font-size: 15px;
    font-style: italic;
    color: var(--ink-3);
    text-align: center;
  }

  .gutter {
    position: absolute;
    top: 0;
    bottom: 0;
    left: -78px;
    width: 64px;
  }

  @media (min-width: 1400px) {
    .book {
      grid-template-columns: 220px minmax(0, 660px) 220px;
    }

    .aside {
      grid-row: 1;
      grid-column: 3;
      max-width: none;
      margin-top: 0;
      padding-top: 12px;
    }
  }

  @media (max-width: 859.98px) {
    .running {
      display: none;
    }

    .head {
      justify-content: space-between;
    }

    nav {
      gap: 18px;
      font-size: 16px;
    }

    .book {
      display: block;
      padding: 28px var(--gutter) 72px 34px;
    }

    .aside {
      max-width: 240px;
      margin: 40px auto 0;
    }

    .gutter {
      left: -28px;
      width: 22px;
    }
  }

  /* His page's first lines (the comps' decision 8): under the figure, his name over the title, his dates and their
     grade, what it is. */
  .byline {
    margin: 0 0 10px;
    font-size: 24px;
    font-weight: 330;
    line-height: 1.3;
    color: var(--ink-2);
  }

  .born {
    margin: 6px 0 8px;
    font-size: 18px;
    line-height: 1.5;
    color: var(--ink-2);
    font-feature-settings: 'lnum', 'tnum';
  }

  .born span {
    display: block;
    text-wrap: pretty;
  }

  .grade {
    margin-left: 4px;
    font: 520 13px var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
  }

  .what {
    max-width: 56ch;
    margin: 0 0 40px;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-2);
  }

  .what .quiet {
    font-style: normal;
  }
</style>
