<script lang="ts">
import { type Snippet, tick } from 'svelte';
import { BAND_HEIGHT } from '../../lib/reading/band';
import { type BookPage, LAST_PAGE, pageTitles } from '../../lib/reading/book';
import type { Place, PromptFact } from '../../lib/reading/notes';
import { type Box, DISSOLVE_MS, type Grain, grainAt, grainsFrom } from '../../lib/reading/stardust';
import Prose from './Prose.svelte';
import Stardust from './Stardust.svelte';
import { swipe } from './swipe';

/**
 * A kept reading as a book (the comps' decisions 1 and 6): one page at a time, turned by the folio's buttons, the arrow
 * keys or a swipe; then a last page, "Then and now", that `last` draws. Turning moves focus to the new page's heading.
 */
type Props = {
  title: string;
  /** A line above the title, as a master's name sits over his reading's (the Saints & Sages comps' decision 8). */
  byline?: Snippet;
  /** The line under the title: words, or a snippet when it carries links. */
  sub: string | Snippet;
  /** A line under the first page's title, such as the note after a reading is kept. */
  notice?: string | null;
  pages: readonly BookPage[];
  last: Snippet;
  /** The last page's title: "Then and now" for a visitor's reading, "About this reading" for a master's. */
  lastTitle?: string;
  /** One more page after the back matter, as the reading's questions are (own-key comps decision 11). */
  after?: { title: string; render: Snippet };
  /** The figure that opens a page, by its number ("Then and now" is the last). */
  figure?: Snippet<[number]>;
  /** What stands under a page's words, by its number, as the globe's lines do. */
  below?: Snippet<[number]>;
  /** Shows a tag on the page's globe; only while the page open has one. */
  globe?: (id: string, go: boolean) => void;
  page?: number;
  facts: ReadonlyMap<string, readonly PromptFact[]>;
  place: (id: string) => Place;
  href: (id: string) => string;
  unchecked?: boolean;
  still: boolean;
};
let {
  title,
  byline,
  sub,
  notice = null,
  pages,
  last,
  lastTitle = LAST_PAGE,
  after,
  figure,
  below,
  globe,
  page = $bindable(0),
  facts,
  place,
  href,
  unchecked = false,
  still,
}: Props = $props();

const titles = $derived([...pageTitles(pages, lastTitle), ...(after ? [after.title] : [])]);
let heading = $state<HTMLElement | null>(null);
let leaf = $state<HTMLElement | null>(null);
let sheet = $state<HTMLElement | null>(null);
let dust = $state.raw<Grain[] | null>(null);
let turns = 0;

/** The lines of the page as it is, where the window shows them, for its dust. */
function linesOf(root: HTMLElement): Box[] {
  return [...root.querySelectorAll('p, li, h1, h2, h3, blockquote')].flatMap((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return [...range.getClientRects()]
      .filter((r) => r.width > 0 && r.bottom > 0 && r.top < innerHeight)
      .map((r) => ({ left: r.left, top: r.top, width: r.width, height: r.height }));
  });
}

/**
 * Turns to a page, as a reader would: focus goes to its heading, and its top is put in view under the sky band at
 * once, so the old page's dust dissolves where it stood rather than over a page gliding past.
 */
export async function turn(to: number): Promise<void> {
  if (to < 0 || to >= titles.length || to === page) return;
  // The old page dissolves into stardust as the new one comes in (the comps' decision 6); a still page just changes.
  if (!still && sheet) {
    turns += 1;
    dust = grainsFrom(linesOf(sheet), turns);
  }
  page = to;
  await tick();
  heading?.focus({ preventScroll: true });
  if (leaf && leaf.getBoundingClientRect().top < BAND_HEIGHT) {
    leaf.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}

function key(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) {
    return;
  }
  if (event.key === 'ArrowRight') void turn(page + 1);
  else if (event.key === 'ArrowLeft') void turn(page - 1);
}
</script>

<svelte:window onkeydown={key} />

<article class="leaf" bind:this={leaf} use:swipe={(direction) => void turn(page + direction)}>
  {#key page}
    <div class="sheet" bind:this={sheet}>
      {#if page === 0}
        {@render byline?.()}
        <h1 tabindex="-1" bind:this={heading}>{title}</h1>
        {#if typeof sub === 'string'}<p class="sub">{sub}</p>{:else}{@render sub()}{/if}
        {#if notice}<p class="notice">{notice}</p>{/if}
        {#if pages[0]?.title}<h2>{pages[0].title}</h2>{/if}
      {:else}
        <h2 tabindex="-1" bind:this={heading}>{titles[page]}</h2>
      {/if}
      <!-- The figure is read after the heading focus lands on, and drawn above it (`order`). -->
      <div class="figure">{@render figure?.(page)}</div>
      {#if page < pages.length}
        <Prose blocks={pages[page]?.blocks ?? []} {facts} {place} {href} {globe} {unchecked} />
        {@render below?.(page)}
      {:else}
        {#if page === pages.length}{@render last()}{:else}{@render after?.render()}{/if}
      {/if}
    </div>
  {/key}
  <footer class="folio">
    <button
      type="button"
      class="turn"
      class:gone={page === 0}
      aria-label={`Back to ${titles[page - 1] ?? ''}`}
      onclick={() => void turn(page - 1)}
    >
      <svg width="20" height="12" viewBox="0 0 20 12" aria-hidden="true">
        <path d="M19 6H2M6.5 1.5 2 6l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.5"></path>
      </svg><span>{titles[page - 1] ?? ''}</span>
    </button>
    <span class="number" aria-live="polite">{page + 1} of {titles.length}</span>
    <button
      type="button"
      class="turn"
      class:gone={page === titles.length - 1}
      aria-label={`On to ${titles[page + 1] ?? ''}`}
      onclick={() => void turn(page + 1)}
    >
      <span>{titles[page + 1] ?? ''}</span><svg width="20" height="12" viewBox="0 0 20 12" aria-hidden="true">
        <path d="M1 6h17M13.5 1.5 18 6l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.5"></path>
      </svg>
    </button>
  </footer>
</article>

{#if dust}
  {@const grains = dust}
  <Stardust frame={(t) => grains.map((grain) => grainAt(grain, t))} duration={DISSOLVE_MS} onend={() => (dust = null)} />
{/if}

<style>
  .leaf {
    min-height: 560px;
    outline: none;
    /* A sideways drag turns the page: left to the browser, it would claim the drag and the swipe would never end. */
    touch-action: pan-y pinch-zoom;
  }

  .sheet {
    display: flex;
    flex-direction: column;
  }

  .figure {
    order: -1;
  }

  h1,
  h2 {
    margin: 0;
    font-weight: 300;
    letter-spacing: -0.012em;
    line-height: 1.04;
    text-wrap: balance;
    outline: none;
  }

  h1 {
    margin-bottom: 10px;
    font-size: clamp(40px, 4.2vw, 58px);
  }

  h2 {
    margin-bottom: 24px;
    font-size: clamp(30px, 3vw, 42px);
  }

  .sub,
  .notice {
    max-width: 56ch;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-2);
  }

  .sub {
    margin: 0 0 40px;
  }

  .notice {
    margin: -24px 0 40px;
    font-size: 16px;
    color: var(--arc-soft);
  }

  .folio {
    display: flex;
    align-items: center;
    justify-content: space-between;
    max-width: 62ch;
    margin-top: 48px;
    padding-top: 16px;
    border-top: 1px solid rgb(241 234 217 / 0.1);
  }

  .turn {
    display: inline-flex;
    gap: 10px;
    align-items: center;
    padding: 8px 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 18px;
    color: var(--ink-2);
    cursor: pointer;
    transition: color 0.25s var(--ease-out);
  }

  .turn:hover {
    color: var(--ink);
  }

  .turn.gone {
    visibility: hidden;
  }

  .number {
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  @media (max-width: 859.98px) {
    .turn span {
      display: none;
    }
  }
</style>
