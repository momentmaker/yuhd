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
  it("leaves a margin of night around each chart, so nothing it draws is cut at the image's edge", async () => {
    // #given the three images, the Jyotish chart's frame among them, drawn right up to its figure's edge
    const images = await chartImages(EXACT, 'south');
    // #then every pixel of each image's outer two rows and columns is the night ground (#03050b)
    const edges = await Promise.all(
      images.map(async (image) => {
        const bitmap = await createImageBitmap(new Blob([new Uint8Array(image.bytes)], { type: 'image/png' }));
        const canvas = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height });
        const context = canvas.getContext('2d');
        if (!context) throw new Error('this browser gave the test no canvas');
        context.drawImage(bitmap, 0, 0);
        const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
        let drawn = 0;
        for (let y = 0; y < bitmap.height; y += 1) {
          for (let x = 0; x < bitmap.width; x += 1) {
            if (x > 1 && y > 1 && x < bitmap.width - 2 && y < bitmap.height - 2) continue;
            const i = (y * bitmap.width + x) * 4;
            if (Math.abs((data[i] ?? 0) - 3) + Math.abs((data[i + 1] ?? 0) - 5) + Math.abs((data[i + 2] ?? 0) - 11) > 6)
              drawn += 1;
          }
        }
        return [image.name, drawn];
      }),
    );
    expect(edges).toEqual([
      ['human-design.png', 0],
      ['jyotish.png', 0],
      ['bazi.png', 0],
    ]);
  });

  it('draws the three charts as PNGs at twice their size: the bodygraph, the D1 in the chosen style, the pillars', async () => {
    const images = await chartImages(EXACT, 'south');
    const sizes = await Promise.all(
      images.map(async (image) => {
        const bitmap = await createImageBitmap(new Blob([new Uint8Array(image.bytes)], { type: 'image/png' }));
        return [image.name, bitmap.width, bitmap.height];
      }),
    );
    // each with 8 units of night around its figure
    expect(sizes).toEqual([
      ['human-design.png', 1072, 1152],
      ['jyotish.png', 992, 992],
      ['bazi.png', 1312, 752],
    ]);
  });

  it("keeps the charts it draws off the screen out of the keyboard's reach while it draws them", async () => {
    // #given a watch on what is added to the page
    const hosts: Element[] = [];
    const watch = new MutationObserver((records) => {
      for (const record of records)
        for (const node of record.addedNodes) if (node instanceof HTMLElement) hosts.push(node);
    });
    watch.observe(document.body, { childList: true });
    // #when the three images are drawn
    await chartImages(EXACT, 'south');
    watch.disconnect();
    // #then each chart was drawn in a place no focus or reader can enter
    expect([hosts.length, hosts.every((host) => host instanceof HTMLElement && host.inert)]).toEqual([3, true]);
  });

  it('draws the Jyotish chart in the style the visitor chose', async () => {
    const [south, north] = await Promise.all([chartImages(EXACT, 'south'), chartImages(EXACT, 'north')]);
    const bytes = (images: typeof south) => images.find((i) => i.name === 'jyotish.png')?.bytes ?? new Uint8Array();
    expect(bytes(south).length).toBeGreaterThan(1000);
    expect(bytes(south)).not.toEqual(bytes(north));
  });
});
