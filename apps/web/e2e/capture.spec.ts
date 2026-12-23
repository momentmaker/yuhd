import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { seedReading as keptSeed } from '../lighthouse/seed-device';
import { SEED_ID, seedProfile, seedReading } from './helpers';

const REVIEW = new URL('../../../.impeccable/review/', import.meta.url);

/** Captures for the Impeccable finish review: run with CAPTURE=1 on desktop-chromium and phone-chromium. */
test('finish-review captures of the chart page, settled', async ({ page }, info) => {
  test.skip(!process.env['CAPTURE'], 'set CAPTURE=1 to write the finish-review captures');
  test.skip(!['desktop-chromium', 'phone-chromium'].includes(info.project.name), 'one desktop and one phone');
  mkdirSync(fileURLToPath(REVIEW), { recursive: true });
  await seedProfile(page);
  await page.goto(`/chart?still#${SEED_ID}`);
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible({ timeout: 60_000 });
  const name = info.project.name === 'desktop-chromium' ? 'desktop' : 'mobile';
  await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, REVIEW)), fullPage: true });
  await page.screenshot({ path: fileURLToPath(new URL(`${name}-first-viewport.png`, REVIEW)) });
});

/** The reading page's states for its finish review (spec 3b §3), each at a desktop's and a phone's width. */
test('finish-review captures of the reading page: menu, a kept reading with a note open, paste-back, keepsake', async ({
  page,
}, info) => {
  test.skip(!process.env['CAPTURE'], 'set CAPTURE=1 to write the finish-review captures');
  test.skip(!['desktop-chromium', 'phone-chromium'].includes(info.project.name), 'one desktop and one phone');
  const folder = new URL('reading/', REVIEW);
  mkdirSync(fileURLToPath(folder), { recursive: true });
  const name = info.project.name === 'desktop-chromium' ? 'desktop' : 'mobile';
  const file = (shot: string): string => fileURLToPath(new URL(`${name}-${shot}`, folder));
  // Each state is shot from the document's top: the sky band is fixed, so a scrolled full-page shot paints it mid-page.
  const shoot = async (state: string): Promise<void> => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: file(`${state}.png`), fullPage: true });
    await page.screenshot({ path: file(`${state}-first-viewport.png`) });
  };
  await seedProfile(page);
  await seedReading(page, keptSeed());
  await page.goto(`/reading?still#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'The Deer Who Builds a House' })).toBeVisible();
  // The band, the constellation and the threads wait for the birth sky, which the engine places after the page opens.
  await expect(page.getByText(/^Its constellation: \d+ of \d+ stars? so far$/)).toBeVisible({ timeout: 60_000 });
  // A mark that cites a body, so its thread runs up to the band (a center or a type has no body to reach).
  await page
    .getByRole('button', { name: /^Jyotish: Moon/ })
    .first()
    .click();
  await expect(page.locator('[data-reading-thread]').first()).toBeAttached();
  await expect
    .poll(() =>
      page
        .getByRole('note')
        .evaluate((note) => [note, ...note.querySelectorAll('*')].every((n) => getComputedStyle(n).opacity === '1')),
    )
    .toBe(true);
  await shoot('reading-note');
  // The thread's whole run, from the open mark up to its body on the band.
  await page.locator('.pt[aria-expanded="true"]').first().scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 120));
  await page.screenshot({ path: file('reading-note-mark-viewport.png') });
  // The last page, where the constellation is complete.
  await page.getByRole('button', { name: 'Then and now' }).first().click();
  await expect(page.getByText('Its constellation, complete')).toBeVisible();
  await shoot('then-and-now');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.keepsake svg').first()).toBeVisible();
  await shoot('keepsake');
  // How it prints: A4 with the keepsake's own page margins, which print emulation on a screen doesn't apply.
  if (name === 'desktop') await page.pdf({ path: file('keepsake.pdf'), format: 'A4' });
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: 'A new reading' }).click();
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled({ timeout: 60_000 });
  await page.getByRole('button', { name: /^Your gifts/ }).click();
  await shoot('menu');
  await page
    .getByRole('textbox', { name: 'The reading, pasted' })
    .fill(
      '# For you\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧. Not this ⟦hd:type:generator⟧, nor this ⟦??⟧.',
    );
  await page.getByRole('button', { name: 'Check it' }).click();
  await expect(page.getByText(/^3 citations/)).toBeVisible();
  await shoot('paste-back');
  await page.getByText(/^3 citations/).scrollIntoViewIfNeeded();
  await page.screenshot({ path: file('paste-back-result-viewport.png') });
  // The chart page's navigation with its Reading link, at the narrowest phone width the site designs for.
  if (name === 'mobile') {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/chart?still#${SEED_ID}`);
    await expect(page.getByRole('link', { name: 'Reading', exact: true })).toBeVisible();
    await page.screenshot({ path: file('chart-nav-390.png'), clip: { x: 0, y: 0, width: 390, height: 160 } });
  }
});

const QUESTION = 'Should I wait for the right moment to start, or begin now?';
const ANSWER =
  'Begin. You were built to start things rather than wait to be asked ⟦hd:type:manifestor⟧, and what you truly want shows up in what you hear yourself say ⟦hd:authority:ego-manifested⟧: say the plan out loud first, then start.';

/**
 * A stand-in Anthropic inside the page, for the own-key captures: its models; a refused key; the first reply held open
 * after its words, as a reading still being written is, or with `broke` broken after them; then whole replies. It runs
 * as an init script, so it holds only what it is given, and no request leaves the browser.
 */
function standInAnthropic({
  reading,
  answer,
  broke = false,
}: {
  reading: string;
  answer: string;
  broke?: boolean;
}): void {
  const real = globalThis.fetch.bind(globalThis);
  const event = (name: string, data: unknown): string => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  const words = (text: string): string =>
    event('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } });
  const ended =
    event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } }) +
    event('message_stop', { type: 'message_stop' });
  let replies = 0;
  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    // A server on this computer that isn't running, as the browser meets one.
    if (url.startsWith('http://localhost:')) throw new TypeError('Failed to fetch');
    if (!url.startsWith('https://api.anthropic.com/')) return real(input, init);
    const request = new Request(input, init);
    if (request.headers.get('x-api-key') !== 'sk-ant-api03-capture') {
      return Response.json(
        { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
        { status: 401 },
      );
    }
    if (url.includes('/v1/models')) {
      return Response.json({
        data: [
          { type: 'model', id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5', max_tokens: 128000 },
          { type: 'model', id: 'claude-sonnet-5-5', display_name: 'Claude Sonnet 5.5', max_tokens: 128000 },
          { type: 'model', id: 'claude-haiku-5-5', display_name: 'Claude Haiku 5.5', max_tokens: 64000 },
        ],
      });
    }
    replies += 1;
    const held = replies === 1;
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(words(held ? reading : answer)));
        if (held && broke) {
          controller.enqueue(
            encoder.encode(
              event('error', { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } }),
            ),
          );
          controller.close();
        } else if (!held) {
          controller.enqueue(encoder.encode(ended));
          controller.close();
        }
        request.signal.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')));
      },
    });
    return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
  };
}

/** The own-key path's states for its finish review (spec 3b §7, comps docs/design/3b-own-key/), desktop and phone. */
test('finish-review captures of the own-key path: provider, problem, models, writing, stopped early, questions, keepsake', async ({
  page,
}, info) => {
  test.skip(!process.env['CAPTURE'], 'set CAPTURE=1 to write the finish-review captures');
  test.skip(!['desktop-chromium', 'phone-chromium'].includes(info.project.name), 'one desktop and one phone');
  const folder = new URL('own-key/', REVIEW);
  mkdirSync(fileURLToPath(folder), { recursive: true });
  const name = info.project.name === 'desktop-chromium' ? 'desktop' : 'mobile';
  /**
   * The state as the visitor sees it, scrolled to it; then the whole page and its first viewport from the top, where the
   * fixed sky band belongs (a full-page shot taken scrolled down paints the band over the page's middle). The site
   * scrolls smoothly, so these scrolls are instant: a shot never lands mid-scroll.
   */
  const shoot = async (state: string): Promise<void> => {
    await page.screenshot({ path: fileURLToPath(new URL(`${name}-${state}-state-viewport.png`, folder)) });
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path: fileURLToPath(new URL(`${name}-${state}.png`, folder)), fullPage: true });
    await page.screenshot({ path: fileURLToPath(new URL(`${name}-${state}-first-viewport.png`, folder)) });
  };
  // The seeded reading, written partway: its first half, cut at a paragraph's end.
  const seeded = String(keptSeed()['text']);
  const partway = seeded.slice(0, seeded.indexOf('\n\n', Math.floor(seeded.length / 2)));
  await page.addInitScript(standInAnthropic, { reading: partway, answer: ANSWER });
  await seedProfile(page);
  await page.goto(`/reading?still#${SEED_ID}`);
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Anthropic', exact: true }).click();
  await shoot('provider');
  const key = page.getByLabel('Your Anthropic key');
  await key.fill('sk-ant-api03-wrong');
  await expect(page.getByText(/^Anthropic didn’t accept this key\./)).toBeVisible();
  await shoot('problem');
  await key.fill('sk-ant-api03-capture');
  await page.getByRole('button', { name: /^Model: Claude Opus 5\.5/ }).click();
  await page.getByRole('checkbox', { name: 'Remember on this device' }).click();
  await expect(page.getByRole('group', { name: 'Models this key can use' })).toBeVisible();
  await shoot('models');
  await page.getByRole('button', { name: 'Write my reading' }).click();
  await expect(page.getByText(/\d+ words · \d+ marks/)).toBeVisible();
  // The page being written from its heading, its last words below the screen, where a phone's foot must still hold
  // the screen's bottom (comps decision 8).
  await page
    .getByRole('heading', { level: 2, name: 'Your gifts' })
    .evaluate((heading) => heading.scrollIntoView({ behavior: 'instant' }));
  await page.screenshot({ path: fileURLToPath(new URL(`${name}-writing-mid-viewport.png`, folder)) });
  await shoot('writing');
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByText(/^Stopped early/)).toBeVisible();
  await shoot('stopped-early');
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'The Deer Who Builds a House' })).toBeVisible();
  await page.getByRole('button', { name: 'Your questions', exact: true }).click();
  await page.getByRole('textbox', { name: 'Ask about this reading' }).fill(QUESTION);
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Ask about this reading' })).toHaveValue('');
  await shoot('your-questions');
  await page.emulateMedia({ media: 'print' });
  await shoot('keepsake');
});

/** The own-key path's other approved states (comps decisions 5, 6, 7 and 10), as the finish review asked: desktop and phone. */
test('finish-review captures of the own-key path: OpenRouter, a server on this computer, a key held, a broken stream', async ({
  page,
}, info) => {
  test.skip(!process.env['CAPTURE'], 'set CAPTURE=1 to write the finish-review captures');
  test.skip(!['desktop-chromium', 'phone-chromium'].includes(info.project.name), 'one desktop and one phone');
  const folder = new URL('own-key/', REVIEW);
  mkdirSync(fileURLToPath(folder), { recursive: true });
  const name = info.project.name === 'desktop-chromium' ? 'desktop' : 'mobile';
  const shoot = async (state: string): Promise<void> => {
    await page.screenshot({ path: fileURLToPath(new URL(`${name}-${state}-state-viewport.png`, folder)) });
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path: fileURLToPath(new URL(`${name}-${state}.png`, folder)), fullPage: true });
    await page.screenshot({ path: fileURLToPath(new URL(`${name}-${state}-first-viewport.png`, folder)) });
  };
  const seeded = String(keptSeed()['text']);
  const partway = seeded.slice(0, seeded.indexOf('\n\n', Math.floor(seeded.length / 2)));
  await page.addInitScript(standInAnthropic, { reading: partway, answer: ANSWER, broke: true });
  await seedProfile(page);
  await page.goto(`/reading?still#${SEED_ID}`);
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled({ timeout: 60_000 });
  await page.getByRole('button', { name: 'OpenRouter', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Connect OpenRouter' })).toBeVisible();
  await shoot('openrouter');
  await page.getByRole('button', { name: 'Ollama', exact: true }).click();
  await expect(page.getByText(/^Can’t reach Ollama\./)).toBeVisible();
  await shoot('local');
  await page.getByRole('button', { name: 'Anthropic', exact: true }).click();
  await page.getByLabel('Your Anthropic key').fill('sk-ant-api03-capture');
  await expect(page.getByRole('button', { name: /^Model: Claude Opus 5\.5/ })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Remember on this device' }).click();
  await page.getByRole('button', { name: /^Model: Claude Opus 5\.5/ }).click();
  await page.getByRole('button', { name: /^Claude Opus 5\.5/ }).click();
  // The choice is kept in the device's database as it is made; a reload at once could cut that write off.
  await page.waitForTimeout(500);
  // A later visit, the key remembered and the model chosen: the section leads the foot.
  await page.reload();
  await expect(page.getByText('Write it with your key')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Write my reading' })).toHaveClass(/\bgo\b/, { timeout: 60_000 });
  await page.getByText('Write it with your key').evaluate((label) => label.scrollIntoView({ behavior: 'instant' }));
  await shoot('held');
  await page.getByRole('button', { name: 'Write my reading' }).click();
  await expect(page.getByRole('button', { name: 'Keep what came' })).toBeVisible();
  await shoot('broke');
});
