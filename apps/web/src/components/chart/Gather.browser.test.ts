import '../../styles/global.css';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { figureTargets } from './figure-targets';
import Gather from './Gather.svelte';

const figure = createRawSnippet(() => ({
  render: () =>
    '<svg viewBox="0 0 100 100" width="200" height="200"><line x1="0" y1="50" x2="100" y2="50" stroke="white"></line></svg>',
}));

/** When the gathering's canvas is first put on the page: the moment the gathering starts. */
function whenStarted(): Promise<{ at: number; canvas: HTMLCanvasElement }> {
  return new Promise((resolve) => {
    const watch = new MutationObserver(() => {
      const canvas = document.querySelector('.gather canvas');
      if (!(canvas instanceof HTMLCanvasElement)) return;
      watch.disconnect();
      resolve({ at: performance.now(), canvas });
    });
    watch.observe(document.body, { childList: true, subtree: true });
  });
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

/** How many of a band of the canvas's pixels are lit, between two heights in CSS pixels from the canvas's top. */
function litPixels(canvas: HTMLCanvasElement, from: number, to: number): number {
  const scale = canvas.height / canvas.getBoundingClientRect().height;
  const top = Math.max(0, Math.round(from * scale));
  const bottom = Math.min(canvas.height, Math.round(to * scale));
  if (bottom <= top) return 0;
  const pixels = canvas.getContext('2d')?.getImageData(0, top, canvas.width, bottom - top).data ?? [];
  let lit = 0;
  for (let i = 3; i < pixels.length; i += 4) if ((pixels[i] ?? 0) >= 32) lit += 1;
  return lit;
}

describe('the gathering', () => {
  it('gathers a figure from stardust when it comes into view, then leaves it settled', async () => {
    const { container } = await render(Gather, { still: false, seed: 7, duration: 150, children: figure });
    const shown = (): string => container.querySelector<HTMLElement>('.figure')?.style.opacity ?? 'missing';
    await expect.poll(() => container.querySelector('canvas')).not.toBeNull();
    await expect.poll(() => container.querySelector('canvas'), { timeout: 3000 }).toBeNull();
    expect(shown()).toBe('');
  });

  it('says the figure has gathered once its timeline ends, and not before', async () => {
    // #given a short gathering, watched for its end
    const ended = new Promise<EventTarget | null>((resolve) =>
      document.addEventListener('gathered', (event) => resolve(event.target), { once: true }),
    );
    // #when it runs to the end
    const { container } = await render(Gather, { still: false, seed: 7, duration: 150, children: figure });
    const root = container.querySelector('.gather');
    expect(root?.hasAttribute('data-gathered')).toBe(false);
    // #then the figure's box says so, with no stardust left
    expect(await ended).toBe(root);
    expect(root?.hasAttribute('data-gathered')).toBe(true);
    expect(container.querySelector('canvas')).toBeNull();
  });

  it('is gathered from the start on a still page', async () => {
    // #given a page asked to hold still
    // #when the figure is drawn
    const { container } = await render(Gather, { still: true, seed: 7, children: figure });
    // #then it has gathered already
    expect(container.querySelector('.gather')?.hasAttribute('data-gathered')).toBe(true);
  });

  it('shows grains across the figure’s own box from the first frame', async () => {
    // #given a gathering slow enough that no grain has moved yet
    const started = whenStarted();
    const { container } = await render(Gather, { still: false, seed: 7, duration: 60_000, children: figure });
    // #when the first frame after it starts is drawn
    const { canvas } = await started;
    await nextFrame();
    // #then the figure's box holds lit grains, and none waits above it in the sky
    const box = container.querySelector('.gather')?.getBoundingClientRect();
    if (!box) throw new Error('no gather box');
    const lift = box.top - canvas.getBoundingClientRect().top;
    expect(litPixels(canvas, lift, lift + box.height)).toBeGreaterThan(100);
    expect(litPixels(canvas, 0, lift - 2)).toBe(0);
  });

  it('takes its duration, from the first grain to the finished figure', async () => {
    // #given a gathering one second long
    const started = whenStarted();
    const ended = new Promise<number>((resolve) =>
      document.addEventListener('gathered', () => resolve(performance.now()), { once: true }),
    );
    // #when it runs
    await render(Gather, { still: false, seed: 7, duration: 1000, children: figure });
    const took = (await ended) - (await started).at;
    // #then it ends a second after it starts
    expect(took).toBeGreaterThanOrEqual(990);
    expect(took).toBeLessThan(1300);
  });

  it('leaves no grain on the figure when it says it has gathered', async () => {
    // #given a gathering watched for its end, its canvas read the moment it says so
    const left = new Promise<number>((resolve) =>
      document.addEventListener(
        'gathered',
        (event) => {
          const canvas = (event.target as Element).querySelector('canvas');
          resolve(canvas ? litPixels(canvas, 0, canvas.getBoundingClientRect().height) : -1);
        },
        { once: true },
      ),
    );
    // #when it runs to the end
    await render(Gather, { still: false, seed: 7, duration: 300, children: figure });
    // #then its dust has faded out as the figure came in
    expect(await left).toBe(0);
  });

  it('shows a still figure at once, with no stardust', async () => {
    const { container } = await render(Gather, { still: true, seed: 7, children: figure });
    expect(container.querySelector('canvas')).toBeNull();
    expect(container.querySelector<HTMLElement>('.figure')?.style.opacity).toBe('');
  });

  it('finds points along what the figure draws, in the figure box', async () => {
    const { container } = await render(Gather, { still: true, seed: 7, children: figure });
    const box = container.querySelector('.gather');
    if (!box) throw new Error('no gather box');
    const points = figureTargets(box, box.getBoundingClientRect(), 4);
    expect(points).toHaveLength(4);
    for (const p of points) expect(p.y).toBeCloseTo(100, 0);
    expect(points[0]?.x).toBeCloseTo(0, 0);
    expect(points[2]?.x).toBeCloseTo(100, 0);
  });
});
