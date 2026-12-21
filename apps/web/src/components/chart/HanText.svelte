<script lang="ts">
import { hanSegments } from '../../lib/chart/han';

type Props = { text: string };
let { text }: Props = $props();
const segments = $derived(hanSegments(text));
</script>

{#each segments as segment, i (i)}{#if segment.han}<span class="han-run" lang="zh-Hans">{segment.text}</span>{:else}{segment.text}{/if}{/each}

<style>
  .han-run {
    font-family: var(--face-han);
    font-weight: 500;
    letter-spacing: 0.04em;
  }
</style>
