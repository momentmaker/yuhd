<script lang="ts">
import type { Snippet } from 'svelte';
import { meaningFor } from '../../lib/chart/meanings';
import type { NowLine } from '../../lib/chart/now';
import HanText from './HanText.svelte';

/** `cited`: the citation ID a reading's note links to (spec §3.5); the lines naming it are lit. */
type Props = {
  strip: { now: NowLine[]; ahead: NowLine[] } | null;
  working: boolean;
  cited?: string | null;
  children?: Snippet;
};
let { strip, working, cited = null, children }: Props = $props();
const uid = $props.id();

const meaningOf = (line: NowLine): string | null =>
  line.ids.map((id) => meaningFor(id)).find((m) => m !== null) ?? null;
</script>

{#snippet lines(list: NowLine[])}
  <ol class="list">
    {#each list as line (line.key)}
      {@const meaning = meaningOf(line)}
      {@const named = cited !== null && line.ids.includes(cited)}
      <li class:on={named} data-cited={named ? '' : undefined}>
        <div class="label" data-thread-part>{line.label}</div>
        <div class="value" data-thread-part><HanText text={line.value} /></div>
        <div class="dates" data-thread-part>{line.dates}</div>
        {#if meaning}<p class="meaning" data-thread-part>{meaning}</p>{/if}
      </li>
    {/each}
  </ol>
{/snippet}

<section class="now-strip" aria-labelledby="{uid}-title">
  <h2 id="{uid}-title" class="headline" data-thread-part>Right now</h2>
  {#if strip}
    {@render lines(strip.now)}
    {#if strip.ahead.length > 0}
      <h3 class="ahead-title" data-thread-part>Turning points ahead</h3>
      {@render lines(strip.ahead)}
    {/if}
  {:else if !working}
    {@render children?.()}
  {/if}
  <p class="working" role="status" data-thread-part>{#if working && !strip}Working out where you are now…{/if}</p>
</section>

<style>
  .now-strip {
    padding: clamp(72px, 9vw, 128px) var(--gutter) 0;
  }

  .headline {
    margin: 0 0 22px;
    font-size: clamp(32px, 3.4vw, 48px);
    font-weight: 300;
    line-height: 1.02;
  }

  .list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    gap: 22px clamp(28px, 3.8vw, 56px);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    flex-direction: column;
    padding-top: 12px;
    border-top: 1px solid var(--ink-4);
  }

  .dates {
    order: 1;
    font-family: var(--face-caps);
    font-size: 13px;
    font-weight: 520;
    line-height: 1.4;
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--arc-soft);
  }

  .on .label,
  .on .value {
    color: var(--arc);
  }

  .value {
    order: 2;
    margin-top: 4px;
    font-size: 21px;
    line-height: 1.3;
  }

  .label {
    order: 3;
    font-size: 16px;
    color: var(--ink-3);
  }

  .meaning {
    order: 4;
    margin-top: 6px;
    color: var(--ink-2);
  }

  .ahead-title {
    margin: 44px 0 14px;
    font-family: var(--face-caps);
    font-size: 15px;
    font-weight: 600;
    line-height: 1.3;
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .working {
    margin: 0;
    font-style: italic;
    color: var(--ink-2);
  }
</style>
