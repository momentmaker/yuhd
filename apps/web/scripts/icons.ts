import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = new URL('../public/icons/', import.meta.url).pathname;
const MARK = `<svg viewBox="0 0 30 38" fill="none" xmlns="http://www.w3.org/2000/svg">
  <line x1="15" y1="1" x2="15" y2="37" stroke="#f1ead9" stroke-width="1.4"/>
  <ellipse cx="15" cy="19" rx="13" ry="6.5" transform="rotate(-18 15 19)" stroke="#f1ead9" stroke-width="1.4"/>
  <circle cx="26.2" cy="15" r="2" fill="#f2a65a"/>
</svg>`;
const SIZES: [string, number, number][] = [
  ['icon-192.png', 192, 0.62],
  ['icon-512.png', 512, 0.62],
  ['icon-maskable-512.png', 512, 0.46],
  ['apple-touch-icon.png', 180, 0.6],
];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  for (const [name, size, share] of SIZES) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    const markHeight = Math.round(size * share);
    await page.setContent(
      `<body style="margin:0;background:#03050b;display:grid;place-items:center;width:${size}px;height:${size}px">` +
        MARK.replace('<svg ', `<svg height="${markHeight}" `) +
        '</body>',
    );
    await page.screenshot({ path: `${OUT}${name}` });
    await page.close();
  }
} finally {
  await browser.close();
}
console.log('wrote public/icons');
