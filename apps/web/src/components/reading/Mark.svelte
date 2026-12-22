<script lang="ts">
import type { Tradition } from '../../lib/reading/notes';

/**
 * A tradition's mark, drawn from its own chart (the comps' decision 3): a bodygraph center for Human Design, the North
 * Indian diamond for Jyotish, a pillar for BaZi, a round point for the sky, and a plain ring for a tag yuhd can't read.
 * Drawn in SVG, so it is the same on every device. Its colors come from `--mark-fill`, `--mark-stroke`, `--mark-halo`
 * and `--mark-glow`, set by whatever holds it.
 */
type Props = { tradition: Tradition | null; size?: number };
let { tradition, size = 14 }: Props = $props();
</script>

<svg class="mk" viewBox="-7 -7 14 14" width={size} height={size} aria-hidden="true" data-tradition={tradition ?? 'none'}>
  <circle class="halo" r="7"></circle>
  {#if tradition === 'hd'}
    <path class="shape" d="M0 -4.5 L4.7 3.3 H-4.7Z"></path>
  {:else if tradition === 'jy'}
    <path class="shape" d="M0 -4.5 L4.5 0 L0 4.5 L-4.5 0Z"></path>
  {:else if tradition === 'bz'}
    <rect class="shape" x="-2" y="-4.6" width="4" height="9.2" rx="1.4"></rect>
  {:else if tradition === 'sky'}
    <circle class="shape" r="3"></circle>
  {:else}
    <circle class="shape" r="3.6"></circle>
  {/if}
</svg>

<style>
  .mk {
    flex: none;
    overflow: visible;
  }

  .halo {
    fill: var(--mark-halo, none);
    transition: fill 0.3s var(--ease-out);
  }

  .shape {
    fill: var(--mark-fill, var(--arc-soft));
    stroke: var(--mark-stroke, none);
    stroke-width: 1;
    filter: var(--mark-glow, none);
    transition:
      fill 0.3s var(--ease-out),
      filter 0.3s var(--ease-out);
  }
</style>
