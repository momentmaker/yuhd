<script lang="ts">
type Props = {
  name: string;
  birthLine: string;
  conventionsLong: string;
  conventionsShort: string;
  warnings: readonly string[];
  recomputed: string | null;
  notice: string;
  /** Whether this chart is kept on the device; `fromLink` when a link carried it onto a device that keeps others. */
  keeps: boolean;
  fromLink: boolean;
  daylight: boolean;
  onexport: () => void;
  onconventions: () => void;
  /** The block of words, which the page measures so the sky's guard keeps the arc from running along them. */
  element?: HTMLElement | null;
};
let {
  name,
  birthLine,
  conventionsLong,
  conventionsShort,
  warnings,
  recomputed,
  notice,
  keeps,
  fromLink,
  daylight,
  onexport,
  onconventions,
  element = $bindable(null),
}: Props = $props();
</script>

<div class="who" class:day={daylight} bind:this={element}>
  <!-- The name is as the visitor typed it, in whatever language: only the engine's own Han text is tagged zh-Hans. -->
  <h1 class="name" data-sky-text tabindex="-1">{name}</h1>
  {#if birthLine}<p class="birth-line" data-sky-text>{birthLine}</p>{/if}
  {#if conventionsLong}
    <p class="conv" data-sky-text>
      <span class="long">{conventionsLong}</span><span class="short">{conventionsShort}</span> ·
      <button class="quiet" type="button" onclick={onconventions}>change</button>
    </p>
  {/if}
  {#each warnings as warning, i (i)}<p class="note" data-sky-text>{warning}</p>{/each}
  {#if recomputed}<p class="note" data-sky-text>{recomputed}</p>{/if}
  {#if !keeps}
    <p class="note" data-sky-text>
      <span>
        {fromLink
          ? "This chart came from a link, so it isn't kept on this device. Export it to keep a copy."
          : "This window can't keep your chart. Export it to keep a copy."}
      </span>
      <button class="quiet" type="button" onclick={onexport}>Export</button>
    </p>
  {/if}
  <p class="note" class:filled={notice !== ''} role="status" data-sky-text>{notice}</p>
</div>

<style>
  .who {
    position: absolute;
    z-index: 3;
    top: 88px;
    left: var(--gutter);
    max-width: 600px;
    text-shadow: var(--halo);
  }

  .who.day {
    text-shadow: var(--day-halo);
  }

  .name {
    margin: 0;
    font-size: clamp(46px, 5vw, 72px);
    font-weight: 300;
    line-height: 1;
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
  }

  .name:focus:not(:focus-visible) {
    outline: none;
  }

  .birth-line {
    margin: 14px 0 0;
    font-size: clamp(18px, 1.4vw, 21px);
    font-style: italic;
    line-height: 1.4;
    color: var(--ink-2);
  }

  .conv {
    margin: 10px 0 0;
    font-family: var(--face-caps);
    font-size: 13.5px;
    font-weight: 520;
    line-height: 1.6;
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .short {
    display: none;
  }

  .note {
    max-width: 46ch;
    margin: 12px 0 0;
    font-size: 16px;
    color: var(--ink-2);
  }

  .note[role='status']:not(.filled) {
    margin: 0;
  }

  .quiet {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  @media (max-width: 860px) {
    .who {
      top: 72px;
      right: var(--gutter);
    }

    .birth-line {
      margin-top: 10px;
      font-size: 17px;
    }

    .long {
      display: none;
    }

    .short {
      display: inline;
    }
  }
</style>
