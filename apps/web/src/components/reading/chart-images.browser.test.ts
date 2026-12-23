import '@fontsource-variable/noto-serif-sc';
import '@fontsource-variable/ysabeau';
import '@fontsource-variable/ysabeau-sc';
import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT, WINDOW } from '../../lib/chart/testing';
import BaziImage from './BaziImage.svelte';
import { chartImages } from './chart-images';

describe("the BaZi chart's image", () => {
  it('draws the four pillars, hour to year, with the day master named and each pillar in its characters', async () => {
    const { container } = await render(BaziImage, { envelope: EXACT });
    expect([...container.querySelectorAll('[data-pillar]')].map((n) => n.getAttribute('data-pillar'))).toEqual([
      'hour',
      'day',
      'month',
      'year',
    ]);
    await expect.element(page.getByText('day master')).toBeInTheDocument();
    expect(container.querySelector('[data-pillar="day"]')?.textContent).toContain('庚');
  });

  it('says the hour pillar needs an exact birth time when the time is unknown', async () => {
    const { container } = await render(BaziImage, { envelope: WINDOW });
    expect(container.querySelector('[data-pillar="hour"]')?.textContent).toContain('needs an exact birth time');
  });
});

describe("the download's chart images", () => {
  it('draws the three charts as PNGs at twice their size: the bodygraph, the D1 in the chosen style, the pillars', async () => {
    const images = await chartImages(EXACT, 'south');
    const sizes = await Promise.all(
      images.map(async (image) => {
        const bitmap = await createImageBitmap(new Blob([new Uint8Array(image.bytes)], { type: 'image/png' }));
        return [image.name, bitmap.width, bitmap.height];
      }),
    );
    expect(sizes).toEqual([
      ['human-design.png', 1040, 1120],
      ['jyotish.png', 960, 960],
      ['bazi.png', 1280, 720],
    ]);
  });

  it('draws the Jyotish chart in the style the visitor chose', async () => {
    const [south, north] = await Promise.all([chartImages(EXACT, 'south'), chartImages(EXACT, 'north')]);
    const bytes = (images: typeof south) => images.find((i) => i.name === 'jyotish.png')?.bytes ?? new Uint8Array();
    expect(bytes(south).length).toBeGreaterThan(1000);
    expect(bytes(south)).not.toEqual(bytes(north));
  });
});
