<script lang="ts">
import type { Profile } from '../../lib/storage/profiles';
import ProfileSwitcher from './ProfileSwitcher.svelte';

/** `keeps`: the device keeps profiles. `kept`: the open chart is one of them, so its birth details can be edited. */
type Props = { profile: Profile | null; profiles: readonly Profile[]; keeps: boolean; kept: boolean };
let { profile, profiles, keeps, kept }: Props = $props();
</script>

<nav class="chart-top" aria-label="Site">
  <a class="brand" data-sky-text href="/" aria-label="yuhd, home">
    <svg viewBox="0 0 30 38" fill="none" aria-hidden="true">
      <line x1="15" y1="1" x2="15" y2="37" stroke="currentColor" stroke-width="1.4"></line>
      <ellipse cx="15" cy="19" rx="13" ry="6.5" transform="rotate(-18 15 19)" stroke="currentColor" stroke-width="1.4"></ellipse>
      <circle cx="26.2" cy="15" r="2" fill="var(--ember)"></circle>
    </svg>yuhd
  </a>
  <span class="space"></span>
  {#if profile && kept}<a class="quiet edit" data-sky-text href={`/#edit-${profile.id}`}>Edit birth details</a>{/if}
  <a class="quiet" data-sky-text href="/profiles">Your profiles</a>
  {#if profile}<ProfileSwitcher current={profile} {profiles} {keeps} />{/if}
</nav>

<style>
  .chart-top {
    position: absolute;
    z-index: 5;
    top: 22px;
    right: var(--gutter);
    left: var(--gutter);
    display: flex;
    align-items: center;
    gap: 26px;
    font-size: 17px;
    color: var(--ink-2);
    text-shadow: var(--halo);
  }

  .brand {
    font-size: 24px;
  }

  .brand svg {
    width: 22px;
    height: 28px;
  }

  .space {
    flex: 1;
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

  @media (max-width: 860px) {
    .chart-top {
      gap: 18px;
      font-size: 16px;
    }

    .edit {
      display: none;
    }

    .quiet {
      white-space: nowrap;
    }
  }
</style>
