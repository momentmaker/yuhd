import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { MARK_PATHS, MARK_SUN, MARK_VIEW_BOX } from '../src/lib/mark.ts';
import { skyImage } from '../worker/sky-image.ts';

/**
 * Draws the social cards: the site's own, public/og.png, and the repository's, which has no API and is uploaded by hand
 * under GitHub's Settings, Social preview. Both show the winter solstice of 2026 at 21:00 in Kyoto.
 */
const root = new URL('..', import.meta.url);
const CARDS = [
  { file: new URL('public/og.png', root), width: 1200, height: 630 },
  { file: new URL('../../.github/social-card.png', root), width: 1280, height: 640 },
];

const sky = skyImage(new Date('2026-12-21T12:00:00Z'), { ground: false });
const face = (style: string, name: string): string => {
  const file = new URL(`node_modules/@fontsource-variable/ysabeau/files/ysabeau-latin-wght-${name}.woff2`, root);
  return `@font-face{font-family:Ysabeau;font-style:${style};font-weight:1 1000;src:url(data:font/woff2;base64,${readFileSync(file).toString('base64')})}`;
};

const card = `<!doctype html><style>
${face('normal', 'normal')}${face('italic', 'italic')}
body{margin:0;height:100vh;position:relative;overflow:hidden;background:#050507;color:#f1ead9;font-family:Ysabeau}
.sky{position:absolute;inset:0 0 auto;width:100%;display:block}
.words{position:absolute;inset:auto 0 0;padding:0 56px 38px;display:flex;align-items:flex-end;justify-content:space-between}
h1{margin:0;font-size:78px;font-weight:300;line-height:1;letter-spacing:-.02em}
p{margin:14px 0 0;font-size:29px;font-style:italic;font-weight:400;color:rgb(241 234 217/.82)}
.brand{display:flex;align-items:center;gap:14px;font-size:44px;font-weight:340;line-height:1;padding-bottom:3px}
.brand svg{height:56px}
</style>
<img class="sky" src="data:image/svg+xml;base64,${Buffer.from(sky).toString('base64')}">
<div class="words"><div><h1>One sky, three readings.</h1><p>Jyotish, Human Design and BaZi, worked out in your browser</p></div>
<div class="brand"><svg viewBox="${MARK_VIEW_BOX}" fill="none"><g stroke="#f1ead9" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="${MARK_PATHS.loop}"/><path d="${MARK_PATHS.meridian}"/></g><circle cx="${MARK_SUN.cx}" cy="${MARK_SUN.cy}" r="6.5" fill="#f2a65a"/></svg>yuhd</div></div>`;

const browser = await chromium.launch();
try {
  for (const { file, width, height } of CARDS) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await page.setContent(card);
    await page.evaluate(() => document.fonts.ready);
    writeFileSync(file, await page.screenshot());
    console.log(`wrote ${file.pathname}`);
  }
} finally {
  await browser.close();
}
