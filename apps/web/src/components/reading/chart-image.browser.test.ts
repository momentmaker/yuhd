import '@fontsource-variable/noto-serif-sc';
import '../../styles/global.css';
import { afterEach, describe, expect, it } from 'vitest';
import { frozenSvg, svgPng } from './chart-image';

const NS = 'http://www.w3.org/2000/svg';

/** A figure styled only by the page's style sheet, as the chart page's figures are, with Han characters in it. */
function figure(): SVGSVGElement {
  const style = document.head.appendChild(document.createElement('style'));
  style.dataset.testFigure = '';
  style.textContent =
    '.lit-cell { fill: #ffe2b4; } .han { font-family: var(--face-han); font-size: 40px; fill: #f1ead9; }';
  const svg = document.body.appendChild(document.createElementNS(NS, 'svg'));
  svg.dataset.testFigure = '';
  svg.setAttribute('viewBox', '0 0 200 100');
  svg.innerHTML =
    '<rect class="lit-cell" x="10" y="10" width="60" height="60"></rect><text class="han" x="90" y="60">庚午</text>';
  return svg;
}

async function pixels(png: Blob): Promise<Uint8ClampedArray> {
  const bitmap = await createImageBitmap(png);
  const canvas = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height });
  const context = canvas.getContext('2d');
  if (!context) throw new Error('this browser gave the test no canvas');
  context.drawImage(bitmap, 0, 0);
  return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
}

afterEach(() => {
  for (const node of document.querySelectorAll('[data-test-figure]')) node.remove();
});

describe('a chart figure as an image', () => {
  it("writes each element's page style into the drawing, so it keeps its look away from the page", async () => {
    const markup = await frozenSvg(figure(), '#03050b');
    const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
    expect(doc.querySelector('.lit-cell')?.getAttribute('style')).toContain('fill: rgb(255, 226, 180)');
    expect(doc.querySelector('.han')?.getAttribute('style')).toContain('Noto Serif SC Variable');
  });

  it("draws numbers as the page does: the site's lining, even-width figures, not the font's old-style ones", async () => {
    // #given a figure under the page's body, which sets lining-nums and tabular-nums for every number on the site
    const doc = new DOMParser().parseFromString(await frozenSvg(figure(), '#03050b'), 'image/svg+xml');
    // #then its words carry the same figures into the drawing
    expect(doc.querySelector('.han')?.getAttribute('style')).toContain(
      'font-variant-numeric: lining-nums tabular-nums',
    );
  });

  it('keeps where the page moved an element to, as the Jyotish chart moves its planets', async () => {
    const svg = figure();
    svg.insertAdjacentHTML(
      'beforeend',
      '<g class="moved" style="transform: translate(30px, 40px)"><circle r="4"></circle></g>',
    );
    const doc = new DOMParser().parseFromString(await frozenSvg(svg, '#03050b'), 'image/svg+xml');
    expect(doc.querySelector('.moved')?.getAttribute('style')).toContain('transform: matrix(1, 0, 0, 1, 30, 40)');
  });

  it('lays the night ground under it, and carries the Han font its text needs', async () => {
    const markup = await frozenSvg(figure(), '#03050b');
    const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
    expect(doc.querySelector('svg > rect')?.getAttribute('fill')).toBe('#03050b');
    // and only Noto Serif SC's subsets holding its two characters, no Latin face, since it draws no Latin words
    const faces = doc.querySelector('style')?.textContent?.match(/font-family:'[^']+'/g) ?? [];
    expect([faces.length >= 1 && faces.length <= 2, faces.every((f) => f.includes('Noto Serif SC Variable'))]).toEqual([
      true,
      true,
    ]);
  });

  it("draws its Han characters in the font it carries: not the browser's fallback, and not hidden for it", async () => {
    // #given the frozen figure, the same without the fonts it carries, and the same without its words
    const markup = await frozenSvg(figure(), '#03050b');
    const bare = markup.replace(/<style>.*?<\/style>/s, '');
    const wordless = markup.replace(/<text[^>]*>.*?<\/text>/s, '');
    // #when each is drawn
    const size = { width: 200, height: 100, scale: 1 };
    const carried = await pixels(await svgPng(markup, size));
    const fallback = await pixels(await svgPng(bare, size));
    const blank = await pixels(await svgPng(wordless, size));
    // #then the carried font is drawn: WebKit hides words until their font lands, so a hasty drawing has none
    const differs = (a: Uint8ClampedArray, b: Uint8ClampedArray): boolean => a.some((value, i) => value !== b[i]);
    expect([differs(carried, fallback), differs(carried, blank)]).toEqual([true, true]);
  });

  it('draws as a PNG twice the size of the figure, in WebKit as in Chromium', async () => {
    const png = await svgPng(await frozenSvg(figure(), '#03050b'), { width: 200, height: 100, scale: 2 });
    const bitmap = await createImageBitmap(png);
    expect([png.type, bitmap.width, bitmap.height]).toEqual(['image/png', 400, 200]);
  });
});
