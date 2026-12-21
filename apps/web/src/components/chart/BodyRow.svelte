<script lang="ts">
import type { BodyLinks, SkyBody } from '../../lib/chart/links';
import { selectBody } from './actions';

type Props = { links: readonly BodyLinks[]; selected: SkyBody; onselect: (body: SkyBody) => void };
let { links, selected, onselect }: Props = $props();

const uid = $props.id();
const askId = `${uid}-ask`;

function keepInView(event: FocusEvent & { currentTarget: HTMLElement }): void {
  event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
</script>

<div class="bodies" role="group" aria-labelledby={askId}>
  <span class="ask" id={askId} data-thread-part>Touch a body to light it</span>
  {#each links as link (link.body)}
    <button
      class="body"
      type="button"
      data-thread-part
      onfocus={keepInView}
      aria-pressed={link.body === selected} use:selectBody={{ body: link.body, onselect }}>
      {link.label}
    </button>
  {/each}
</div>

<style>
  .bodies {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 6px 22px;
    padding: 30px 0 10px;
    border-bottom: 1px solid var(--ink-4);
  }

  .ask {
    margin-right: 4px;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-2);
  }

  .body {
    padding: 6px 0;
    border: 0;
    border-bottom: 1px solid transparent;
    background: none;
    font: inherit;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-3);
    cursor: pointer;
    /* Quick enough that the underline lands on a newly lit body with the readings that swap at once. */
    transition:
      color 0.12s var(--ease-out),
      border-color 0.12s var(--ease-out);
  }

  .body:hover {
    border-bottom-color: var(--ink-4);
    color: var(--ink);
  }

  .body[aria-pressed='true'] {
    border-bottom-color: var(--arc);
    color: var(--arc);
  }

  @media (max-width: 860px) {
    .bodies {
      flex-wrap: nowrap;
      margin: 0 calc(-1 * var(--gutter));
      padding: 22px var(--gutter) 10px;
      overflow-x: auto;
      scrollbar-width: none;
    }

    .ask,
    .body {
      flex: none;
    }

    .body {
      padding: 10px 0;
    }
  }
</style>
