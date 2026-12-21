import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { MARK_PATHS, MARK_SMALL_PATHS, MARK_SUN, MARK_VIEW_BOX } from '../src/lib/mark.ts';

const PUBLIC = new URL('../public/', import.meta.url).pathname;
const OUT = `${PUBLIC}icons/`;
const INK = '#f1ead9';
const EMBER = '#f2a65a';
const NIGHT = '#03050b';

type Paths = { loop: string; meridian: string };

/** The mark's own SVG body. Weights are in the mark's 100-unit box, so each use picks the one its size needs. */
function markBody(paths: Paths, strokeWidth: number, sunRadius: number): string {
  return (
    `<g fill="none" stroke="${INK}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="${paths.loop}"/><path d="${paths.meridian}"/></g>` +
    `<circle cx="${MARK_SUN.cx}" cy="${MARK_SUN.cy}" r="${sunRadius}" fill="${EMBER}"/>`
  );
}

/** The favicon: the small cut on a night tile, weighted to read at 16px and 32px alike. */
const FAVICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><title>yuhd</title>' +
  `<rect width="32" height="32" rx="7" fill="${NIGHT}"/>` +
  `<g transform="translate(2.6 3.5) scale(0.25)">${markBody(MARK_SMALL_PATHS, 10, 11)}</g>` +
  '</svg>\n';

/** The app icons: the full mark, at the thin weight of the sky's lines. */
const MARK = `<svg viewBox="${MARK_VIEW_BOX}" xmlns="http://www.w3.org/2000/svg">${markBody(MARK_PATHS, 3.6, 5)}</svg>`;
const SIZES: [string, number, number][] = [
  ['icon-192.png', 192, 0.62],
  ['icon-512.png', 512, 0.62],
  ['icon-maskable-512.png', 512, 0.46],
  ['apple-touch-icon.png', 180, 0.6],
];

writeFileSync(`${PUBLIC}favicon.svg`, FAVICON);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  for (const [name, size, share] of SIZES) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    const markHeight = Math.round(size * share);
    await page.setContent(
      `<body style="margin:0;background:${NIGHT};display:grid;place-items:center;width:${size}px;height:${size}px">` +
        MARK.replace('<svg ', `<svg height="${markHeight}" `) +
        '</body>',
    );
    await page.screenshot({ path: `${OUT}${name}` });
    await page.close();
  }
} finally {
  await browser.close();
}
console.log('wrote public/favicon.svg and public/icons');
