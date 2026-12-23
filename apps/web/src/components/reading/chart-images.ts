import type { ChartEnvelope } from '@yuhd/engine';
import { type Component, flushSync, mount, unmount } from 'svelte';
import type { ChartStyle } from '../../lib/chart/rasi-geometry';
import type { ZipFile } from '../../lib/reading/zip';
import Bodygraph from '../chart/Bodygraph.svelte';
import RasiChart from '../chart/RasiChart.svelte';
import BaziImage from './BaziImage.svelte';
import { frozenSvg, svgPng } from './chart-image';

/** The night ground the charts are drawn on, as on the page. */
const NIGHT = '#03050b';
const SCALE = 2;
/** Night around each figure, in its own units, so a frame drawn to its edge isn't cut at the image's. */
const MARGIN = 8;
const ignore = (): void => {};

/** One chart drawn off the screen, at its own size, and saved as a PNG of its figure. */
async function imageOf<Props extends Record<string, unknown>>(
  component: Component<Props>,
  props: Props,
  name: string,
): Promise<ZipFile> {
  const host = document.body.appendChild(document.createElement('div'));
  host.style.cssText = 'position: fixed; top: 0; left: -10000px; width: 640px';
  host.setAttribute('aria-hidden', 'true');
  const app = mount(component, { target: host, props });
  try {
    flushSync();
    const svg = host.querySelector('svg');
    if (!svg) throw new Error(`the ${name} chart drew nothing to save`);
    const [, , width = 0, height = 0] = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
    const png = await svgPng(await frozenSvg(svg, NIGHT, MARGIN), {
      width: width + MARGIN * 2,
      height: height + MARGIN * 2,
      scale: SCALE,
    });
    return { name, bytes: new Uint8Array(await png.arrayBuffer()) };
  } finally {
    void unmount(app);
    host.remove();
  }
}

/**
 * The download's three chart images (spec §3.3): the bodygraph, the D1 in the visitor's chosen style, and the four
 * pillars, each drawn from the chart page's own figures (BaZi's from an SVG of the same pillars), with its fonts.
 */
export async function chartImages(envelope: ChartEnvelope, style: ChartStyle): Promise<ZipFile[]> {
  const shared = { envelope, selected: 'sun' as const, phone: false, still: true, onselect: ignore };
  return [
    await imageOf(Bodygraph, shared, 'human-design.png'),
    await imageOf(RasiChart, { ...shared, varga: 'd1' as const, style }, 'jyotish.png'),
    await imageOf(BaziImage, { envelope }, 'bazi.png'),
  ];
}
