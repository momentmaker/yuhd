<script lang="ts">
import type { Snippet } from 'svelte';
import type { BookPage } from '../../lib/reading/book';
import type { Place, PromptFact } from '../../lib/reading/notes';
import Prose from './Prose.svelte';

/**
 * A reading as it is written with the visitor's key (own-key comps decision 8): the book opens at once, its newest
 * page filling as the words arrive and ending with the writing point; the visitor follows the writing, unless they
 * turned back to an earlier page. The foot holds the tally and Stop, or how the writing ended.
 */
type Props = {
  title: string;
  sub: string;
  pages: readonly BookPage[];
  /** Still being written: the line under the title breathes, and the words so far end with the writing point. */
  writing: boolean;
  foot: Snippet;
  page?: number;
  facts: ReadonlyMap<string, readonly PromptFact[]>;
  place: (id: string) => Place;
  href: (id: string) => string;
  still: boolean;
};
let { title, sub, pages, writing, foot, page = $bindable(0), facts, place, href, still }: Props = $props();

let shownPages = 0;
$effect(() => {
  const count = pages.length;
  // The visitor on the newest page follows the writing on to the next; one who turned back stays where they are.
  if (count > shownPages && page >= shownPages - 1) page = Math.max(0, count - 1);
  shownPages = count;
});

const shown = $derived(pages[page] ?? pages.at(-1));
/** The page shown, by its place: its marks light as they arrive only while it is in view. */
const at = $derived(page < pages.length ? page : pages.length - 1);
</script>

<article class="leaf" aria-busy={writing}>
  <h1 tabindex="-1">{title}</h1>
  <p class="sub" class:live={writing && !still} class:writing>{sub}</p>
  {#if shown?.title}<h2>{shown.title}</h2>{/if}
  {#if shown}
    {#key at}
      <Prose
        blocks={shown.blocks}
        {facts}
        {place}
        {href}
        writing={writing && shown === pages.at(-1)}
        {still}
      />
    {/key}
  {/if}
  <div class="writing-foot">{@render foot()}</div>
</article>

<style>
  .leaf {
    min-height: 560px;
  }

  /* The foot's wrapper takes no box of its own, so a foot that sticks to the screen's bottom sticks within the page. */
  .writing-foot {
    display: contents;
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

  .sub {
    max-width: 56ch;
    margin: 0 0 40px;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-2);
  }

  /* While it writes, a breathing point leads the line under the title. */
  .sub.writing::before {
    content: '';
    display: inline-block;
    width: 6px;
    height: 6px;
    margin: 0 10px 2px 0;
    border-radius: 50%;
    background: var(--arc);
    box-shadow: 0 0 10px rgb(255 226 180 / 0.8);
  }

  /* A breath: a swell in and out, never a dip that holds. */
  .sub.live::before {
    animation: breathe 2.4s ease-in-out infinite;
  }

  @keyframes breathe {
    0%,
    100% {
      opacity: 1;
    }

    50% {
      opacity: 0.45;
    }
  }
</style>
