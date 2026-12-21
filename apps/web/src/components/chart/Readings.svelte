<script lang="ts">
import type { Snippet } from 'svelte';
import type { Reading } from '../../lib/chart/readings';

type Props = { title: string; readings: readonly Reading[]; children?: Snippet };
let { title, readings, children }: Props = $props();

const uid = $props.id();
const titleId = `${uid}-title`;
</script>

<section class="lit" aria-labelledby={titleId}>
  <h2 id={titleId} class="visually-hidden">{title}</h2>
  <div class="three">
    {#each readings as reading (reading.tradition)}
      <div class="r" data-thread={reading.none ? null : 'reading'}>
        <h3>{reading.tradition}</h3>
        <p data-thread-part>{#each reading.parts as part, i (i)}{#if part.kind === 'strong'}<strong>{part.text}</strong>{:else if part.kind === 'han'}<span class="reading-han" lang="zh-Hans">{part.text}</span>{:else if part.kind === 'none'}<span class="none">{part.text}</span>{:else}{part.text}{/if}{/each}</p>
        {#if reading.cites.length > 0}
          <span class="reading-cite" aria-hidden="true" data-thread-part>{reading.cites.map((id) => `⟦${id}⟧`).join(' ')}</span>
        {/if}
      </div>
    {/each}
  </div>
  {@render children?.()}
</section>

<style>
  .lit {
    position: relative;
    z-index: 3;
    margin-top: -2px;
    padding: 0 var(--gutter);
  }

  .three {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: clamp(28px, 3.8vw, 56px);
  }

  .r {
    min-height: 150px;
    padding-top: 16px;
    border-top: 1px solid rgb(255 226 180 / 0.7);
  }

  h3 {
    margin: 0;
    font-family: var(--face-caps);
    font-size: 15px;
    font-weight: 600;
    line-height: 1.3;
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  p {
    margin: 8px 0 0;
    font-size: clamp(18px, 1.4vw, 21px);
    line-height: 1.38;
    color: var(--ink-2);
    text-wrap: pretty;
  }

  strong {
    font-weight: 440;
    color: var(--ink);
  }

  .none {
    font-style: italic;
    color: var(--ink-3);
  }

  .reading-han {
    font-family: var(--face-han);
    font-size: 1.45em;
    font-weight: 500;
    letter-spacing: 0.06em;
    color: var(--arc);
  }

  .reading-cite {
    display: block;
    margin-top: 10px;
    font-size: 15px;
    letter-spacing: 0.01em;
    color: var(--arc-soft);
  }

  @media (max-width: 860px) {
    .three {
      grid-template-columns: 1fr;
      gap: 26px;
    }

    .r {
      min-height: 0;
    }
  }
</style>
