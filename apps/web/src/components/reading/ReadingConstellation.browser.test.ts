import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { bookOf } from '../../lib/reading/book';
import { constellationOf } from '../../lib/reading/constellation';
import { parseReading } from '../../lib/reading/markdown';
import ReadingConstellation from './ReadingConstellation.svelte';

const SKY = { moon: { lon: 50, lat: 0 }, saturn: { lon: 290, lat: 0 }, jupiter: { lon: 112, lat: 0 } };
const IDS = new Set(['jy:moon:sign:taurus', 'jy:saturn:sign:capricorn', 'jy:jupiter:sign:cancer']);
const { pages } = bookOf(
  parseReading(
    '## One\n\nSaturn ⟦jy:saturn:sign:capricorn⟧, Moon ⟦jy:moon:sign:taurus⟧.\n\n## Two\n\nJupiter ⟦jy:jupiter:sign:cancer⟧.',
    IDS,
  ),
);

describe("a reading's constellation", () => {
  it('is an image named by its stars, the ones read so far bright and the page’s own ringed', async () => {
    const { container } = await render(ReadingConstellation, { constellation: constellationOf(pages, 1, SKY) });
    await expect
      .element(page.getByRole('img', { name: "This reading's constellation: Saturn, Moon and Jupiter" }))
      .toBeInTheDocument();
    expect([container.querySelectorAll('.star.seen').length, container.querySelectorAll('.here').length]).toEqual([
      3, 1,
    ]);
  });

  it("parts its lines around each star's name with the Darkness Halo: the ground's color on screen, paper in ink", async () => {
    // #given the constellation beside the page, and on the keepsake's cover
    const onScreen = await render(ReadingConstellation, { constellation: constellationOf(pages, 1, SKY) });
    const inInk = await render(ReadingConstellation, {
      constellation: constellationOf(pages, pages.length, SKY, { ink: true }),
      ink: true,
    });
    // #then each name is painted over a 4px stroke of what lies behind it, so a line passing under it stops short
    const halo = (container: HTMLElement) => {
      const style = getComputedStyle(container.querySelector('text') as Element);
      return [style.stroke, style.strokeWidth, style.paintOrder.startsWith('stroke')];
    };
    expect([halo(onScreen.container), halo(inInk.container)]).toEqual([
      ['rgb(5, 5, 7)', '4px', true],
      ['rgb(255, 255, 255)', '4px', true],
    ]);
  });

  it('prints in ink on the keepsake’s cover, with no ring', async () => {
    const { container } = await render(ReadingConstellation, {
      constellation: constellationOf(pages, pages.length, SKY, { ink: true }),
      ink: true,
    });
    expect(container.querySelector('svg.ink')).not.toBeNull();
    expect(container.querySelectorAll('.here').length).toBe(0);
  });
});
