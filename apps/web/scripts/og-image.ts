import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const PORT = 4418;
const root = new URL('..', import.meta.url).pathname;

async function waitFor(url: string, timeoutMs = 30_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // The preview server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`${url} did not answer within ${timeoutMs} ms`);
}

const server = spawn('pnpm', ['exec', 'astro', 'preview', '--port', String(PORT), '--ignore-lock'], {
  cwd: root,
  stdio: 'ignore',
});
try {
  await waitFor(`http://localhost:${PORT}/`);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await page.goto(`http://localhost:${PORT}/?still&at=2026-12-21T12:00:00Z&place=Kyoto`);
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${root}public/og.png` });
  } finally {
    await browser.close();
  }
} finally {
  server.kill();
}
console.log('wrote public/og.png');
