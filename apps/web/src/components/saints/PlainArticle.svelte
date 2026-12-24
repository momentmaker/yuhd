<script lang="ts">
import type { ArticlePage, Run } from '../../lib/saints-and-sages/article';

/**
 * A master's reading as plain text, for a browser that runs no script (spec §6.2): rendered on the server only, in the
 * page's no-script block. A numbered list is numbered, words both strong and emphasized stay both (a deferred minor).
 */
let { pages }: { pages: ArticlePage[] } = $props();
</script>

{#snippet runs(list: Run[])}{#each list as run, i (i)}{#if run.cite}<small>{run.text}</small>{:else if run.strong && run.em}<strong><em>{run.text}</em></strong>{:else if run.strong}<strong>{run.text}</strong>{:else if run.em}<em>{run.text}</em>{:else}{run.text}{/if}{/each}{/snippet}

{#each pages as section, i (i)}
  <section>
    <h2>{section.title}</h2>
    {#each section.blocks as block, j (j)}
      {#if block.kind === 'list'}
        {#if block.ordered}
          <ol start={block.start}>
            {#each block.items as item, k (k)}<li>{@render runs(item)}</li>{/each}
          </ol>
        {:else}
          <ul>
            {#each block.items as item, k (k)}<li>{@render runs(item)}</li>{/each}
          </ul>
        {/if}
      {:else if block.kind === 'h3'}
        <h3>{block.runs.map((run) => run.text).join('')}</h3>
      {:else}
        <p class={block.kind === 'quote' ? 'quote' : undefined}>{@render runs(block.runs)}</p>
      {/if}
    {/each}
  </section>
{/each}
