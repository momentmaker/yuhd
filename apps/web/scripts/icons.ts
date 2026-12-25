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

/** The favicon again as an ICO, which is what Google Search and the DuckDuckGo icons Umami shows can read. */
const ICO_SIZES = [16, 32, 48, 96];

/** An ICO file: a 6-byte header, a 16-byte entry for each picture, then the PNGs themselves. */
function ico(pictures: { size: number; png: Buffer }[]): Buffer {
  const header = Buffer.alloc(6 + 16 * pictures.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pictures.length, 4);
  let offset = header.length;
  pictures.forEach(({ size, png }, i) => {
    const entry = 6 + 16 * i;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...pictures.map(({ png }) => png)]);
}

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
  const pictures: { size: number; png: Buffer }[] = [];
  for (const size of ICO_SIZES) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(
      `<body style="margin:0">${FAVICON.replace('<svg ', '<svg style="display:block;width:100vw;height:100vh" ')}</body>`,
    );
    pictures.push({ size, png: await page.screenshot({ omitBackground: true }) });
    await page.close();
  }
  writeFileSync(`${PUBLIC}favicon.ico`, ico(pictures));
} finally {
  await browser.close();
}
console.log('wrote public/favicon.svg, public/favicon.ico and public/icons');
