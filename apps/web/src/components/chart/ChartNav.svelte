<script lang="ts">
import { MARK_PATHS, MARK_SUN, MARK_VIEW_BOX } from '../../lib/mark';
import type { Profile } from '../../lib/storage/profiles';
import ProfileSwitcher from './ProfileSwitcher.svelte';

/**
 * `keeps`: the device keeps profiles. `kept`: the open chart is one of them, so its birth details can be edited and
 * its readings opened (spec §2.1: the chart page gains a "Reading" link).
 */
type Props = { profile: Profile | null; profiles: readonly Profile[]; keeps: boolean; kept: boolean };
let { profile, profiles, keeps, kept }: Props = $props();
</script>

<nav class="chart-top" aria-label="Site">
  <a class="brand" data-sky-text href="/" aria-label="yuhd, home">
    <svg viewBox={MARK_VIEW_BOX} fill="none" aria-hidden="true">
      <g stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
        <path d={MARK_PATHS.loop}></path>
        <path d={MARK_PATHS.meridian}></path>
      </g>
      <circle cx={MARK_SUN.cx} cy={MARK_SUN.cy} r="6.5" fill="var(--ember)"></circle>
    </svg>yuhd
  </a>
  {#if profile && kept}
    <a class="quiet" data-sky-text href={`/reading#${profile.id}`}>Reading</a>
    <a class="quiet edit" data-sky-text href={`/#edit-${profile.id}`}>Edit birth details</a>
  {/if}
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

  /* The brand holds the left; everything else sits right, with no spacer to spend a gap on. */
  .brand {
    margin-right: auto;
    font-size: 24px;
  }

  .brand svg {
    width: 24px;
    height: 28px;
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
    /* Tight enough that a ten-letter profile name shows whole beside the Reading link at 390px. */
    .chart-top {
      gap: 12px;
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
