<script lang="ts">
/**
 * The book's contents (the comps' decision 1): "A new reading", this reading's pages with the current one lit and the
 * read ones marked, and the profile's earlier readings, newest first. On a phone the pages wrap into a row. A master's
 * reading leads back to the Saints & Sages index instead, with no earlier readings.
 */
type Entry = { id: string; date: string; what: string; by: string };
type Props = {
  pages: readonly string[];
  current: number;
  visited: ReadonlySet<number>;
  earlier: readonly Entry[];
  /** The menu is open, so "A new reading" is where the visitor is. */
  onMenu: boolean;
  onturn: (page: number) => void;
  onopen: (id: string) => void;
  onnew: () => void;
  /** While a reading is written: the pages it was asked for that haven't begun, listed dimmed with nothing to turn to. */
  coming?: readonly string[];
  /** A reading is being written: A new reading and the earlier readings wait, and Stop is the way out. */
  writing?: boolean;
  /** A way back in place of "A new reading", for a reading no one adds to, as a master's page leads back to the index. */
  back?: { href: string; label: string };
};
let {
  pages,
  current,
  visited,
  earlier,
  onMenu,
  onturn,
  onopen,
  onnew,
  coming = [],
  writing = false,
  back,
}: Props = $props();
</script>

<nav class="contents" aria-label="This reading">
  {#if back}
    <a class="new" href={back.href}>
      <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true">
        <path d="M15 6H2M6.5 1.5 2 6l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.3"></path>
      </svg>{back.label}
    </a>
  {:else}
  <button
    type="button"
    class="new"
    aria-current={onMenu ? 'page' : undefined}
    aria-disabled={writing ? 'true' : undefined}
    onclick={() => writing || onnew()}
  >
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M6 1v10M1 6h10" stroke="currentColor" stroke-width="1.3"></path>
    </svg>A new reading
  </button>
  {/if}
  {#if pages.length + coming.length > 0}
    <ol class="sections">
      {#each pages as title, i (i)}
        <li>
          <button
            type="button"
            class:read={visited.has(i)}
            aria-current={!onMenu && i === current ? 'page' : undefined}
            onclick={() => onturn(i)}>{title}</button
          >
        </li>
      {/each}
      {#each coming as title, i (i)}
        <li class="unwritten">{title}<span class="visually-hidden">, still to be written</span></li>
      {/each}
    </ol>
  {/if}
  {#if earlier.length > 0}
    <p class="earlier-title">Earlier readings</p>
    <ul class="earlier">
      {#each earlier as entry (entry.id)}
        <li>
          <button type="button" aria-disabled={writing ? 'true' : undefined} onclick={() => writing || onopen(entry.id)}>
            {entry.date}<span>{entry.what}</span><span class="by">{entry.by}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</nav>

<style>
  .contents {
    padding-top: 12px;
  }

  button {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }

  .new {
    display: inline-flex;
    gap: 10px;
    align-items: center;
    margin-bottom: 28px;
    font-size: 17px;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
  }

  a.new:hover {
    text-decoration-color: var(--arc);
  }

  .new[aria-current='page'] {
    color: var(--ink);
    text-decoration-color: var(--arc);
  }

  .new[aria-disabled='true'],
  .earlier button[aria-disabled='true'] {
    color: var(--ink-3);
    text-decoration: none;
    cursor: default;
  }

  .sections {
    margin: 0 0 40px;
    padding: 0;
    list-style: none;
  }

  .sections button {
    position: relative;
    display: block;
    width: 100%;
    padding: 8px 0 8px 18px;
    font-size: 18px;
    color: var(--ink-3);
    transition: color 0.3s var(--ease-out);
  }

  /* A page still to be written: dimmed, in roman, as the comps set it (decision 8); italic is the voice's. */
  .unwritten {
    padding: 8px 0 8px 18px;
    font-size: 18px;
    color: var(--ink-4);
  }

  .sections button:hover {
    color: var(--ink-2);
  }

  .sections button[aria-current='page'] {
    color: var(--ink);
  }

  .sections button[aria-current='page']::before,
  .sections button.read::before {
    position: absolute;
    top: 50%;
    border-radius: 50%;
    content: '';
  }

  .sections button[aria-current='page']::before {
    left: 0;
    width: 5px;
    height: 5px;
    margin-top: -2px;
    background: var(--arc);
    box-shadow: 0 0 10px rgb(255 226 180 / 0.7);
  }

  .sections button.read:not([aria-current='page'])::before {
    left: 1px;
    width: 3px;
    height: 3px;
    margin-top: -1px;
    background: var(--arc-soft);
  }

  .earlier-title {
    margin: 0 0 8px;
    font: 600 15px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  .earlier {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .earlier button {
    padding: 6px 0;
    font-size: 16px;
    color: var(--ink-3);
  }

  .earlier button:hover {
    color: var(--ink-2);
  }

  .earlier span {
    display: block;
    font-size: 14px;
    font-style: italic;
  }

  @media (max-width: 859.98px) {
    .contents {
      margin-bottom: 26px;
      padding: 0 0 18px;
      border-bottom: 1px solid rgb(241 234 217 / 0.1);
    }

    .new {
      margin-bottom: 12px;
    }

    .sections {
      display: flex;
      flex-wrap: wrap;
      gap: 2px 14px;
      margin: 0;
    }

    .sections button,
    .unwritten {
      width: auto;
      padding: 4px 0 4px 12px;
      font-size: 16px;
    }

    /* Earlier readings stay within reach on a phone, as a row of their dates. */
    .earlier-title {
      margin-top: 14px;
    }

    .earlier {
      display: flex;
      flex-wrap: wrap;
      gap: 2px 18px;
    }

    /* Only the date shows, but the button still names what each reading read, for a screen reader. */
    .earlier span {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
</style>
