<script lang="ts">
import { onMount } from 'svelte';
import type { Speck } from '../../lib/reading/stardust';

/**
 * Dust over the page for a moment (the comps' decision 6): a canvas that exists only while its dust moves, so a resting
 * page costs nothing. `frame` says where the dust is `t` ms in; `onend` is called when `duration` has passed.
 */
type Props = { frame: (t: number) => readonly Speck[]; duration: number; onend: () => void };
let { frame, duration, onend }: Props = $props();

let canvas = $state<HTMLCanvasElement | null>(null);

onMount(() => {
  const context = canvas?.getContext('2d');
  if (!canvas || !context) {
    onend();
    return;
  }
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  const start = performance.now();
  let raf = 0;
  const draw = (now: number): void => {
    const t = now - start;
    context.clearRect(0, 0, innerWidth, innerHeight);
    context.globalCompositeOperation = 'lighter';
    for (const speck of frame(Math.min(t, duration))) {
      context.fillStyle = speck.found ? `rgba(255,232,196,${speck.alpha})` : `rgba(255,201,160,${speck.alpha})`;
      context.fillRect(speck.x - 0.7, speck.y - 0.7, 1.4, 1.4);
    }
    if (t < duration) raf = requestAnimationFrame(draw);
    else onend();
  };
  raf = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(raf);
});
</script>

<canvas class="stardust" bind:this={canvas} aria-hidden="true"></canvas>

<style>
  .stardust {
    position: fixed;
    z-index: 6;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  @media print {
    .stardust {
      display: none;
    }
  }
</style>
