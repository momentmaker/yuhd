<script lang="ts">
import { onMount, type Snippet, tick } from 'svelte';
import { dustAt, dustLeft, FIGURE_SHOWN_AT, figureAlpha, GATHER_MS, scatterInBox } from '../../scripts/sky/stardust';
import { figureTargets } from './figure-targets';

/** duration: the whole gathering, from the first grain to the finished figure, in ms. */
type Props = { still: boolean; seed: number; duration?: number; children: Snippet };
let { still, seed, duration = GATHER_MS * FIGURE_SHOWN_AT, children }: Props = $props();

let box = $state<HTMLDivElement | null>(null);
let figure = $state<HTMLDivElement | null>(null);
let canvas = $state<HTMLCanvasElement | null>(null);
let started = $state(false);
/** False on the server and until mounted: the figure waits unseen for the script that gathers it (see .waiting). */
let mounted = $state(false);
let gathered = $state(false);
let progress = $state(0);
let lift = $state(0);
let tall = $state(0);

/** A still page, or a figure that has gathered once, shows the figure itself; the threads wait for this. */
const done = $derived(still || gathered);
const opacity = $derived(done ? null : started ? Math.min(1, Math.max(0, figureAlpha(progress))) : 0);

onMount(() => {
  mounted = true;
  if (still || !box) return;
  const root = box;
  let frame = 0;

  function finish(): void {
    gathered = true;
    root.dispatchEvent(new Event('gathered', { bubbles: true }));
  }

  function gather(rect: DOMRect): void {
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !figure) {
      finish();
      return;
    }
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(tall * dpr);
    const targets = figureTargets(figure, rect, innerWidth < 700 ? 320 : 560).map((p) => ({ x: p.x, y: p.y + lift }));
    const dust = scatterInBox(targets, { width: rect.width, top: lift, height: rect.height }, seed);
    let elapsed = 0;
    let last = performance.now();
    const draw = (now: number): void => {
      // A hidden page stops animation frames; capping each step resumes the gathering where it paused.
      elapsed += Math.min(50, now - last);
      last = now;
      // The dust fades out as the figure comes in, so the last frame, with the figure in full, holds none.
      progress = Math.min(1, elapsed / duration) * FIGURE_SHOWN_AT;
      const left = dustLeft(progress);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, rect.width, tall);
      context.globalCompositeOperation = 'lighter';
      for (const grain of left > 0 ? dust : []) {
        const p = dustAt(grain, progress, now);
        context.fillStyle = `rgba(255,240,214,${p.alpha * (1 - p.settle * 0.6) * left})`;
        context.fillRect(p.x - 0.7, p.y - 0.7, 1.4, 1.4);
      }
      if (elapsed >= duration) {
        finish();
        return;
      }
      frame = requestAnimationFrame(draw);
    };
    // The first frame is drawn at once, so the box is never painted empty while the gathering starts.
    draw(last);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      const rect = root.getBoundingClientRect();
      lift = rect.height * 0.5;
      tall = rect.height + lift;
      started = true;
      void tick().then(() => gather(rect));
    },
    { threshold: 0.2 },
  );
  observer.observe(root);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
});
</script>

<div class="gather" bind:this={box} data-gather data-gathered={done ? '' : null}>
  <div class="figure" class:waiting={!mounted} bind:this={figure} style:opacity={opacity}>
    {@render children()}
  </div>
  {#if started && !done}
    <canvas class="dust" bind:this={canvas} aria-hidden="true" style:top={`${-lift}px`} style:height={`${tall}px`}></canvas>
  {/if}
</div>

<style>
  .gather {
    position: relative;
  }

  /*
   * Rendered on the server, a figure waits unseen for the page's script, which then gathers it, rather than showing and
   * vanishing as the script arrives. Under reduced motion it shows at once, as the script will leave it.
   */
  .waiting {
    opacity: 0;
  }

  @media (prefers-reduced-motion: reduce) {
    .waiting {
      opacity: 1;
    }
  }

  .dust {
    position: absolute;
    left: 0;
    width: 100%;
    pointer-events: none;
  }
</style>
