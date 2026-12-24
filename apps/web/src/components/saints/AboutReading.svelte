<script lang="ts">
import type { CitationCount } from '../../lib/reading/citations';
import type { Master } from '../../lib/saints-and-sages/masters';
import { modelWords } from '../../lib/saints-and-sages/reading';

/**
 * About this reading, in place of Then and now (the Saints & Sages comps' decision 10): what the model was told and what
 * wrote it, the tally, where his dates come from, the prompt itself folded, his episode, and a reading of your own.
 */
type Props = { master: Master; count: CitationCount; prompt: string };
let { master, count, prompt }: Props = $props();

const reading = $derived(master.reading);
const written = $derived(
  reading
    ? new Date(`${reading.written}T12:00:00Z`).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
      })
    : '',
);
</script>

<div class="about">
  {#if reading}
    <p>
      {modelWords(reading.model)} wrote this reading on {written}, from yuhd's remembered prompt, version
      {reading.promptVersion}. It was given his three charts, computed from the sky at his birth, his sex and the dates
      of his birth and death. It was not told his name, or where he was born.
    </p>
  {/if}
  <p>
    Every claim that rests on the charts ends in a mark: {count.total} of them, {count.found === count.total
      ? 'all'
      : count.found} in his chart.
  </p>
  <h3>Where his dates come from</h3>
  <p class="date-note" id="date-note" tabindex="-1"><span class="grade">{master.born.grade}</span> · {master.born.note}</p>
  {#if master.born.place.note}<p class="date-note">{master.born.place.note}</p>{/if}
  <details class="prompt">
    <summary>The prompt it was given</summary>
    <pre>{prompt}</pre>
  </details>
  <p class="onward">
    His episode, “{master.episode.title}”:
    <a class="quiet" href={master.episode.url}>watch it on Saints &amp; Sages</a> or
    <a class="quiet" href={`https://www.youtube.com/watch?v=${master.episode.youtubeId}`}>on YouTube</a>.
  </p>
  <p class="onward"><a class="quiet" href="/">Read your own birth moment</a></p>
</div>

<style>
  .about p {
    max-width: 62ch;
    margin: 0 0 22px;
    font-size: clamp(18px, 1.4vw, 21px);
    line-height: 1.58;
    color: rgb(241 234 217 / 0.88);
  }

  h3 {
    margin: 34px 0 10px;
    font: 600 15px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  .about .date-note {
    font-size: 18px;
    line-height: 1.55;
    color: var(--ink-2);
    outline: none;
  }

  /* Reached from the grade on his first page, the note shows where focus landed, as a fact note opens (DESIGN.md). */
  .date-note:focus-visible,
  .date-note:focus {
    background: linear-gradient(90deg, rgb(255 226 180 / 0.06), transparent 80%);
  }

  .grade {
    font: 520 13px var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .prompt {
    max-width: 62ch;
    margin: 30px 0 28px;
    border-top: 1px solid var(--ink-4);
    border-bottom: 1px solid var(--ink-4);
  }

  summary {
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 14px 0;
    font-size: 18px;
    color: var(--ink-2);
    cursor: pointer;
    list-style: none;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary::before {
    content: '';
    width: 7px;
    height: 7px;
    border-right: 1px solid currentcolor;
    border-bottom: 1px solid currentcolor;
    transform: rotate(-45deg);
    transition: transform 0.3s var(--ease-out);
  }

  .prompt[open] summary::before {
    transform: rotate(45deg);
  }

  pre {
    max-height: 420px;
    margin: 0 0 18px;
    overflow: auto;
    font: 380 15px/1.6 var(--face);
    white-space: pre-wrap;
    color: var(--ink-3);
  }

  .about .onward {
    margin: 0 0 12px;
    font-size: 19px;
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
</style>
