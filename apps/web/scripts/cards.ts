import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { type Browser, chromium } from '@playwright/test';
import { MARK_PATHS, MARK_SUN, MARK_VIEW_BOX } from '../src/lib/mark.ts';
import { skyImage } from '../worker/sky-image.ts';

/**
 * Draws the social cards; build the site first, since the masters' skies are taken from their own index page.
 * - public/og.png: the site's, under the winter solstice of 2026 at 21:00 in Kyoto.
 * - .github/social-card.png: the repository's, the same; GitHub has no API for it, so it is uploaded by hand under
 *   Settings, Social preview.
 * - public/og/<slug>.png: each master of Saints & Sages under the sky he was born under, his reading's constellation
 *   lit; and public/og/saints-and-sages.png, all of them.
 */
const root = new URL('..', import.meta.url);
const PORT = 4438;
const WIDE = { width: 1200, height: 630 };

const face = (style: string, name: string): string => {
  const file = new URL(`node_modules/@fontsource-variable/ysabeau/files/ysabeau-latin-wght-${name}.woff2`, root);
  return `@font-face{font-family:Ysabeau;font-style:${style};font-weight:1 1000;src:url(data:font/woff2;base64,${readFileSync(file).toString('base64')})}`;
};

const BRAND = `<div class="brand"><svg viewBox="${MARK_VIEW_BOX}" fill="none"><g stroke="#f1ead9" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="${MARK_PATHS.loop}"/><path d="${MARK_PATHS.meridian}"/></g><circle cx="${MARK_SUN.cx}" cy="${MARK_SUN.cy}" r="6.5" fill="#f2a65a"/></svg>yuhd</div>`;

const STYLE = `<style>
${face('normal', 'normal')}${face('italic', 'italic')}
body{margin:0;height:100vh;position:relative;overflow:hidden;background:#050507;color:#f1ead9;font-family:Ysabeau;font-feature-settings:"lnum","tnum"}
.night{background:linear-gradient(#03050b,#070b17 45%,#0b0e1b 62%,#050507 82%)}
.sky{position:absolute;inset:0 0 auto;width:100%;display:block}
.words{position:absolute;inset:auto 0 0;padding:0 56px 38px;display:flex;align-items:flex-end;justify-content:space-between}
h1{margin:0;font-size:78px;font-weight:300;line-height:1;letter-spacing:-.02em}
p{margin:14px 0 0;font-size:29px;font-style:italic;font-weight:400;color:rgb(241 234 217/.82)}
.brand{display:flex;align-items:center;gap:14px;font-size:44px;font-weight:340;line-height:1;padding-bottom:3px}
.brand svg{height:56px}
.birth{position:absolute;left:56px;right:56px}
.birth svg{display:block;width:100%;height:auto;overflow:visible}
.birth text{stroke:#060914;stroke-width:5;stroke-linejoin:round;paint-order:stroke}
.birth b{display:block;margin-top:6px;font-size:27px;font-weight:340}
.birth b span{margin-left:12px;font-size:22px;color:rgb(241 234 217/.58)}
.title{margin:18px 0 0;font-size:40px;line-height:1.15;color:#f1ead9}
.dates{font-style:normal;font-size:25px;color:rgb(241 234 217/.62)}
</style>`;

const words = (html: string): string => `<div class="words"><div>${html}</div>${BRAND}</div>`;
const escaped = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

async function draw(browser: Browser, file: URL, size: { width: number; height: number }, body: string): Promise<void> {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await page.setContent(`<!doctype html>${STYLE}${body}`);
  await page.evaluate(() => document.fonts.ready);
  writeFileSync(file, await page.screenshot());
  await page.close();
  console.log(`wrote ${file.pathname}`);
}

type MasterSky = { slug: string; name: string; years: string; title: string; svg: string };

/** Each master's entry as the index draws it at this width, lit, its styles written into the drawing. */
async function masterSkies(browser: Browser, width: number): Promise<MasterSky[]> {
  const page = await browser.newPage({ viewport: { width, height: 1400 }, reducedMotion: 'reduce' });
  await page.goto(`http://localhost:${PORT}/saints-and-sages?still`);
  await page.locator('.entry svg').first().waitFor();
  const skies: MasterSky[] = [];
  for (const entry of await page.locator('.entry').all()) {
    await entry.locator('a').focus();
    await page.waitForTimeout(1500);
    skies.push(
      await entry.evaluate((li) => {
        const KEPT = ['fill', 'fill-opacity', 'stroke', 'stroke-opacity', 'stroke-width', 'stroke-linecap', 'opacity'];
        const TEXT = ['font-size', 'font-style', 'font-weight', 'text-anchor'];
        const words = (selector: string): string => li.querySelector(selector)?.textContent?.trim() ?? '';
        const svg = li.querySelector('svg');
        if (!svg) throw new Error('an entry has no sky');
        const copy = svg.cloneNode(true) as SVGSVGElement;
        const drawn = [...svg.querySelectorAll('*')];
        for (const [i, mark] of [...copy.querySelectorAll('*')].entries()) {
          const style = getComputedStyle(drawn[i] as Element);
          for (const name of mark.tagName === 'text' ? [...KEPT, ...TEXT] : KEPT)
            mark.setAttribute(name, style.getPropertyValue(name));
          mark.removeAttribute('class');
        }
        return {
          slug: (li as HTMLElement).dataset['slug'] ?? '',
          name: words('.who b'),
          years: words('.dates').split('·')[0]?.trim() ?? '',
          title: words('.title'),
          svg: copy.outerHTML,
        };
      }),
    );
  }
  await page.close();
  return skies;
}

async function served(url: string): Promise<void> {
  for (let tries = 0; tries < 100; tries++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // The preview server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`${url} did not answer: run pnpm build first`);
}

const server = spawn('pnpm', ['exec', 'astro', 'preview', '--port', String(PORT), '--ignore-lock'], {
  cwd: root.pathname,
  stdio: 'ignore',
  detached: true,
});
const browser = await chromium.launch();
try {
  const kyoto = skyImage(new Date('2026-12-21T12:00:00Z'), { ground: false });
  const site = `<img class="sky" src="data:image/svg+xml;base64,${Buffer.from(kyoto).toString('base64')}">${words('<h1>One sky, three readings.</h1><p>Jyotish, Human Design and BaZi, worked out in your browser</p>')}`;
  await draw(browser, new URL('public/og.png', root), WIDE, site);
  await draw(browser, new URL('../../.github/social-card.png', root), { width: 1280, height: 640 }, site);

  await served(`http://localhost:${PORT}/saints-and-sages`);
  mkdirSync(new URL('public/og/', root), { recursive: true });
  // A narrow index draws its names larger against its sky, so they still read on a card.
  for (const sky of await masterSkies(browser, 640)) {
    const body = `<div class="birth" style="top:136px">${sky.svg}</div>${words(`<h1>${escaped(sky.name)}</h1><p class="title">${escaped(sky.title)}</p><p class="dates">${escaped(sky.years)} · a birth sky, read without the name</p>`)}`;
    await draw(browser, new URL(`public/og/${sky.slug}.png`, root), WIDE, `<body class="night">${body}`);
  }
  const all = await masterSkies(browser, 900);
  const step = 400 / all.length;
  const stacked = all.map(
    (sky, i) =>
      `<div class="birth" style="top:${Math.round(26 + i * step)}px">${sky.svg}<b>${escaped(sky.name)}<span>${escaped(sky.years)}</span></b></div>`,
  );
  await draw(
    browser,
    new URL('public/og/saints-and-sages.png', root),
    WIDE,
    `<body class="night">${stacked.join('')}${words('<h1>Saints &amp; Sages</h1><p>Birth skies, each read without the name</p>')}`,
  );
} finally {
  await browser.close();
  if (server.pid) process.kill(-server.pid);
}
