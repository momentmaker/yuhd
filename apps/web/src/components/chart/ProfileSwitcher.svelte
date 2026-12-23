<script lang="ts">
import { chartHref } from '../../lib/chart/chart-link';
import { displayName, type Profile } from '../../lib/storage/profiles';

/** `keeps`: where nothing is kept, each link carries its profile's birth details, as the link that opened it did. */
type Props = { current: Profile; profiles: readonly Profile[]; keeps: boolean };
let { current, profiles, keeps }: Props = $props();

const uid = $props.id();
let open = $state(false);
let button = $state<HTMLButtonElement | null>(null);
let root = $state<HTMLDivElement | null>(null);

function close(returnFocus: boolean): void {
  open = false;
  if (returnFocus) button?.focus();
}

$effect(() => {
  if (!open) return;
  const outside = (event: PointerEvent): void => {
    if (root && event.target instanceof Node && !root.contains(event.target)) close(false);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') close(true);
  };
  document.addEventListener('pointerdown', outside);
  document.addEventListener('keydown', onKey);
  return () => {
    document.removeEventListener('pointerdown', outside);
    document.removeEventListener('keydown', onKey);
  };
});
</script>

<div class="switcher" bind:this={root}>
  <button
    bind:this={button}
    class="switch"
    data-sky-text
    type="button"
    aria-expanded={open}
    aria-controls="{uid}-list"
    onclick={() => (open = !open)}
  >
    <span class="visually-hidden">Profile: </span><span class="name">{displayName(current)}</span>
    <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
      <path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" stroke-width="1.4" />
    </svg>
  </button>
  {#if open}
    <ul id="{uid}-list" class="list">
      {#each profiles as profile (profile.id)}
        <li>
          <a
            href={chartHref(profile, keeps)}
            aria-current={profile.id === current.id ? 'page' : undefined}
            onclick={() => close(false)}>{displayName(profile)}</a
          >
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .switcher {
    position: relative;
  }

  .switch {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 0 0 2px;
    border: 0;
    border-bottom: 1px solid var(--ink-3);
    background: none;
    font: inherit;
    font-style: italic;
    font-weight: 420;
    color: var(--ink);
    cursor: pointer;
  }

  .switch:hover {
    border-bottom-color: var(--arc);
  }

  .list {
    position: absolute;
    z-index: 6;
    top: calc(100% + 12px);
    right: 0;
    min-width: 14em;
    margin: 0;
    padding: 10px 0 0;
    border-top: 1px solid var(--ink-4);
    list-style: none;
    text-align: right;
  }

  li + li {
    margin-top: 6px;
  }

  a {
    font-style: italic;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-underline-offset: 0.22em;
  }

  a:hover {
    text-decoration-color: var(--arc);
  }

  a[aria-current='page'] {
    color: var(--arc);
  }

  /* On a phone the navigation holds one line: a long name is cut short here, and is whole in the page's heading. */
  @media (max-width: 860px) {
    .switcher {
      min-width: 0;
    }

    .switch {
      max-width: 100%;
    }

    .name {
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
  }
</style>
