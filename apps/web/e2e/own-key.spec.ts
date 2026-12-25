import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type Route, test } from '@playwright/test';
import { cspTest, SEED_ID, seedProfile } from './helpers';

const ENGINE = { timeout: 60_000 };

/**
 * Playwright's WebKit sends a cross-origin request that needs a CORS preflight past `page.route`, to the real provider,
 * so these stand-ins can't answer it there; the component tests (ReadingPage.own-key.browser.test.ts) run the whole
 * path in WebKit, with fetch injected.
 */
test.beforeEach(({ browserName }) => {
  test.skip(browserName === 'webkit', "Playwright's WebKit routes no request that needs a CORS preflight");
});
const READING = '# The Deer\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧. ';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers':
    'authorization, content-type, x-api-key, anthropic-version, anthropic-dangerous-direct-browser-access',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
};

const event = (name: string, data: unknown): string => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const ANTHROPIC_STREAM = [
  event('message_start', { type: 'message_start', message: { id: 'msg_e2e' } }),
  event('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: READING } }),
  event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } }),
  event('message_stop', { type: 'message_stop' }),
].join('');
const OPENAI_STREAM = [
  `data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: READING }, finish_reason: null }] })}\n\n`,
  `data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] })}\n\n`,
  'data: [DONE]\n\n',
].join('');

/** Answers a browser's CORS preflight as the providers do, or hands the request to `answer`. */
function provider(answer: (route: Route) => Promise<void>): (route: Route) => Promise<void> {
  return async (route) => {
    if (route.request().method() === 'OPTIONS') await route.fulfill({ status: 204, headers: CORS });
    else await answer(route);
  };
}

const sse = (body: string) => ({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body });

/** A stand-in Anthropic: its models, and a reply as `reply` answers it. */
async function standInAnthropic(page: Page, reply: (route: Route) => Promise<void>): Promise<void> {
  await page.route(
    'https://api.anthropic.com/v1/models**',
    provider((route) =>
      route.fulfill({
        status: 200,
        headers: CORS,
        json: { data: [{ type: 'model', id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5', max_tokens: 128000 }] },
      }),
    ),
  );
  await page.route('https://api.anthropic.com/v1/messages', provider(reply));
}

async function openTheMenu(page: Page): Promise<void> {
  await seedProfile(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled(ENGINE);
}

async function pasteAnthropicKey(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Anthropic', exact: true }).click();
  await page.getByLabel('Your Anthropic key').fill('sk-ant-api03-e2e');
  await expect(page.getByRole('button', { name: /^Model: Claude Opus 5\.5/ })).toBeVisible();
}

cspTest(
  "writes a reading with an Anthropic key, streamed from the browser under the site's policy",
  async ({ page, cspViolations }) => {
    // #given the menu, and a stand-in Anthropic that streams a short reading
    await standInAnthropic(page, (route) => route.fulfill(sse(ANTHROPIC_STREAM)));
    await openTheMenu(page);
    await pasteAnthropicKey(page);
    // #when the visitor writes it
    await page.getByRole('button', { name: 'Write my reading' }).click();
    // #then it is kept and opened, with nothing the policy blocked
    await expect(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
    await expect(page.getByText(/written by|kept/i).first()).toBeVisible();
    expect(cspViolations).toEqual([]);
  },
);

test('writes a reading with a pasted OpenRouter key, through the chat-completions adapter', async ({ page }) => {
  await page.route(
    'https://openrouter.ai/api/v1/models',
    provider((route) =>
      route.fulfill({
        status: 200,
        headers: CORS,
        json: { data: [{ id: 'anthropic/claude-opus-5.5', name: 'Anthropic: Claude Opus 5.5' }] },
      }),
    ),
  );
  await page.route(
    'https://openrouter.ai/api/v1/chat/completions',
    provider((route) => route.fulfill(sse(OPENAI_STREAM))),
  );
  await openTheMenu(page);
  await page.getByRole('button', { name: 'OpenRouter', exact: true }).click();
  await page.getByLabel('Or paste an OpenRouter key').fill('sk-or-v1-e2e');
  await expect(page.getByRole('button', { name: /^Model: Anthropic: Claude Opus 5\.5/ })).toBeVisible();
  await page.getByRole('button', { name: 'Write my reading' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
});

test('says a refused key in plain words, back on the menu, and keeps nothing', async ({ page }) => {
  await standInAnthropic(page, (route) =>
    route.fulfill({
      status: 401,
      headers: CORS,
      json: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
    }),
  );
  await openTheMenu(page);
  await pasteAnthropicKey(page);
  await page.getByRole('button', { name: 'Write my reading' }).click();
  await expect(page.getByText(/^Anthropic didn’t accept this key\./)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'A new reading' })).toBeVisible();
});

test('stops a reading the provider has not begun, back on the menu with nothing to say', async ({ page }) => {
  // #given a provider that has not answered yet
  let release: () => void = () => {};
  const answered = new Promise<void>((resolve) => {
    release = resolve;
  });
  await standInAnthropic(page, async (route) => {
    await answered;
    await route.abort().catch(() => undefined);
  });
  await openTheMenu(page);
  await pasteAnthropicKey(page);
  await page.getByRole('button', { name: 'Write my reading' }).click();
  // #when the visitor stops it
  await page.getByRole('button', { name: 'Stop' }).click();
  // #then the menu is back, with no problem said
  await expect(page.getByRole('heading', { level: 1, name: 'A new reading' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  release();
});

test("connects OpenRouter: off to its sign-in and back with a key, the section leading with OpenRouter's models", async ({
  page,
}) => {
  // #given a stand-in OpenRouter: its sign-in sends the visitor straight back with a code
  await page.route('https://openrouter.ai/auth**', async (route) => {
    const back = new URL(new URL(route.request().url()).searchParams.get('callback_url') ?? '');
    back.searchParams.set('code', 'e2e-code');
    await route.fulfill({ status: 302, headers: { location: back.toString() } });
  });
  await page.route(
    'https://openrouter.ai/api/v1/auth/keys',
    provider((route) =>
      route.fulfill({ status: 200, headers: CORS, json: { key: 'sk-or-v1-e2e', user_id: 'user_e2e' } }),
    ),
  );
  await page.route(
    'https://openrouter.ai/api/v1/models',
    provider((route) =>
      route.fulfill({
        status: 200,
        headers: CORS,
        json: { data: [{ id: 'anthropic/claude-opus-5.5', name: 'Anthropic: Claude Opus 5.5' }] },
      }),
    ),
  );
  await openTheMenu(page);
  // #when the visitor connects OpenRouter
  await page.getByRole('button', { name: 'OpenRouter', exact: true }).click();
  await page.getByRole('button', { name: 'Connect OpenRouter' }).click();
  // #then they are back on this profile's reading page, no code in the address, the section leading with the key
  await expect(page.getByText('OpenRouter · Anthropic: Claude Opus 5.5')).toBeVisible(ENGINE);
  expect(new URL(page.url()).search).toBe('');
  expect(new URL(page.url()).hash).toBe(`#${SEED_ID}`);
});

test('the own-key section, opened with a key and its models, passes axe', async ({ page }) => {
  await standInAnthropic(page, (route) => route.fulfill(sse(ANTHROPIC_STREAM)));
  await openTheMenu(page);
  await pasteAnthropicKey(page);
  await page.getByRole('button', { name: /^Model: / }).click();
  await page.getByRole('checkbox', { name: 'Remember on this device' }).click();
  // The pill fades in as the models arrive; its contrast is judged once it is there.
  await expect(page.getByRole('button', { name: 'Write my reading' })).toHaveCSS('opacity', '1');
  const results = await new AxeBuilder({ page }).include('.path').analyze();
  expect(results.violations).toEqual([]);
});

test('keeps Your questions accessible, an answer kept and the box ready for the next (axe)', async ({ page }) => {
  // #given a reading written with the key, and a question answered on its last page
  const answering = [
    event('content_block_delta', {
      type: 'content_block_delta',
      index: 0,
      delta: { type: 'text_delta', text: 'Begin now ⟦hd:type:manifestor⟧.' },
    }),
    event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } }),
    event('message_stop', { type: 'message_stop' }),
  ].join('');
  let replies = 0;
  await standInAnthropic(page, (route) => {
    replies += 1;
    return route.fulfill(sse(replies === 1 ? ANTHROPIC_STREAM : answering));
  });
  await openTheMenu(page);
  await pasteAnthropicKey(page);
  await page.getByRole('button', { name: 'Write my reading' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
  await page.getByRole('button', { name: 'Your questions', exact: true }).click();
  await page.getByRole('textbox', { name: 'Ask about this reading' }).fill('Should I begin now?');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Ask about this reading' })).toHaveValue('');
  // #then the page has nothing axe finds wrong
  const results = await new AxeBuilder({ page }).include('#reading-page').analyze();
  expect(results.violations).toEqual([]);
});

test('asks a kept reading a follow-up with its key, and prints the answer in the keepsake', async ({ page }) => {
  // #given a stand-in Anthropic: the reading first, then an answer to the question
  const answer = 'Begin now: you inform, then act ⟦hd:type:manifestor⟧.';
  const answering = [
    event('content_block_delta', {
      type: 'content_block_delta',
      index: 0,
      delta: { type: 'text_delta', text: answer },
    }),
    event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } }),
    event('message_stop', { type: 'message_stop' }),
  ].join('');
  let replies = 0;
  await standInAnthropic(page, (route) => {
    replies += 1;
    return route.fulfill(sse(replies === 1 ? ANTHROPIC_STREAM : answering));
  });
  await openTheMenu(page);
  await pasteAnthropicKey(page);
  await page.getByRole('button', { name: 'Write my reading' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
  // #when the visitor turns to Your questions and asks one
  await page.getByRole('button', { name: 'Your questions', exact: true }).click();
  await page.getByRole('textbox', { name: 'Ask about this reading' }).fill('Should I begin now?');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  // #then the answer is kept in the thread (the box clears), and prints in the keepsake after the reading
  await expect(page.getByRole('textbox', { name: 'Ask about this reading' })).toHaveValue('');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.keepsake')).toContainText('Should I begin now?');
});
