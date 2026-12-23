import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { EclipticPositions } from '../../lib/chart/birth-sky';
import { bandOf } from '../../lib/reading/band';
import ReadingBand from './ReadingBand.svelte';

const SKY: EclipticPositions = {
  sun: { lon: 278, lat: 0 },
  moon: { lon: 50, lat: 0 },
  saturn: { lon: 290, lat: 0 },
};

describe('the sky band', () => {
  it("lights and names the page's bodies, and leaves the rest of the sky unnamed", async () => {
    // #given a page citing the Moon
    const { container } = await render(ReadingBand, { band: bandOf(SKY, ['moon'], 1000), still: true });
    // #then the Moon is lit and named, and the Sun and Saturn sit on the path unlit
    await expect.element(page.getByText('Moon')).toBeInTheDocument();
    const lit = [...container.querySelectorAll('[data-body].lit')].map((d) => d.getAttribute('data-body'));
    expect([lit, container.querySelector('text')?.textContent]).toEqual([['moon'], 'Moon']);
  });

  it('glides to a new page in 1.1 s, ending as its figure gathers, and jumps when the page is still', async () => {
    // #given a moving band and a still one
    const moving = await render(ReadingBand, { band: bandOf(SKY, ['moon'], 1000), still: false });
    const still = await render(ReadingBand, { band: bandOf(SKY, ['moon'], 1000), still: true });
    const duration = (root: Element) => getComputedStyle(root.querySelector('svg') as Element).transitionDuration;
    // #then only the moving one takes its time
    expect([duration(moving.container), duration(still.container)]).toEqual(['1.1s', '0s']);
  });

  it('keeps out of the accessibility tree, since each mark names its own facts', async () => {
    const { container } = await render(ReadingBand, { band: bandOf(SKY, ['moon'], 1000), still: true });
    expect(container.querySelector('.band')?.getAttribute('aria-hidden')).toBe('true');
  });
});
