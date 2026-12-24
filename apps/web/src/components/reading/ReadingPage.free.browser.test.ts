import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT, fakeEngine, NOW, profileOf, storeWith } from '../../lib/chart/testing';
import type { Check } from '../../lib/reading/free/turnstile';
import { KeyRing } from '../../lib/reading/own-key/keys';
import { buildPrompt, type PromptInput } from '../../lib/reading/prompt';
import type { Profile, ProfileStore } from '../../lib/storage/profiles';
import ReadingPage from './ReadingPage.svelte';

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => {
      items.delete(key);
    },
    setItem: (key, value) => {
      items.set(key, String(value));
    },
  };
}

const READING = '# The Deer\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧. ';
const event = (name: string, data: unknown): string => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const words = (text: string): string =>
  event('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } });
const ENDED = `${event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } })}${event('message_stop', { type: 'message_stop' })}`;
const OPEN = { available: true, open: 2, next: '2026-12-18T15:00:00.000Z', paused: false, siteKey: 'site-key' };
const TOKEN = {
  token: 't.sig',
  provider: 'anthropic',
  model: 'claude-opus-5-5',
  expires: '2026-12-25T12:00:00.000Z',
  questions: 3,
};

type Reply = { chunks?: string[]; holdOpen?: boolean; refuse?: { status: number; kind: string } };

/** A stand-in for the Worker's free API: its status, codes, and each reading streamed as `replies` give them in turn. */
function worker(options: { status?: unknown; replies?: Reply[] } = {}) {
  const asked: { path: string; body: unknown }[] = [];
  const replies = [...(options.replies ?? [{}])];
  const fetcher = async (request: Request, init?: RequestInit): Promise<Response> => {
    const path = new URL(request.url).pathname.replace(/^\/api\/free\//, '');
    asked.push({ path, body: request.method === 'POST' ? await request.clone().json() : null });
    if (path === 'status') return Response.json(options.status ?? OPEN);
    if (path === 'code') return Response.json({ heldUntil: '2026-12-18T12:10:00.000Z' });
    if (path === 'verify') return Response.json(TOKEN);
    const reply = replies.shift() ?? {};
    if (reply.refuse) return Response.json({ kind: reply.refuse.kind }, { status: reply.refuse.status });
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of reply.chunks ?? [words(READING), ENDED]) controller.enqueue(encoder.encode(chunk));
        if (!reply.holdOpen) controller.close();
        init?.signal?.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')));
      },
    });
    return new Response(body, { headers: { 'content-type': 'text/event-stream', 'x-yuhd-provider': 'anthropic' } });
  };
  return { fetcher, asked };
}

/** Turnstile, passed at once. */
const check = async (): Promise<Check> => ({
  answer: async () => 'turnstile-answer',
  renew: () => {},
  remove: () => {},
});

async function openPage(
  profile: Profile,
  fetcher: (request: Request, init?: RequestInit) => Promise<Response>,
  existing?: ProfileStore,
) {
  const store: ProfileStore = existing ?? (await storeWith([profile]));
  const view = await render(ReadingPage, {
    openStore: async () => store,
    engine: fakeEngine(),
    engineVersion: EXACT.engine.version,
    now: () => NOW,
    still: true,
    hash: () => `#${profile.id}`,
    search: () => '',
    afterLoad: async () => {},
    copyText: async () => {},
    printPage: vi.fn(),
    navigate: vi.fn(),
    download: vi.fn(),
    reload: vi.fn(),
    replaceHash: vi.fn(),
    timeZone: 'UTC',
    keys: new KeyRing(memoryStorage()),
    fetch: fetcher,
    check,
  });
  return { store, view };
}

const copyButton = () => page.getByRole('button', { name: 'Copy prompt' });

/** Asks for a free reading as a visitor does: the email, the code from it, then Write my reading. */
async function askFree(): Promise<void> {
  await expect.element(copyButton()).toBeEnabled();
  await page.getByRole('button', { name: 'Ask for a free reading' }).click();
  await page.getByLabelText('Your email').fill('ana@example.com');
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await page.getByLabelText('The code').fill('123456');
  await page.getByRole('button', { name: 'Write my reading' }).click();
}

describe('the reading page, written free (free-reading spec §2)', () => {
  it('offers the free path under Take it to a chat, above your own key, while free readings are on', async () => {
    await openPage(profileOf(EXACT), worker().fetcher);
    await expect.element(page.getByText('A free reading is open now.')).toBeVisible();
    const order = ['Take it to a chat', 'Or have it written here, free', 'Or write it with your own key'];
    const labels = [...document.querySelectorAll('#reading-page .label')].map((l) => l.textContent?.trim() ?? '');
    expect(labels.filter((label) => order.includes(label))).toEqual(order);
  });

  it('shows no free path while free readings are switched off', async () => {
    const free = worker({ status: { available: false, open: 0, next: null, paused: false } });
    await openPage(profileOf(EXACT), free.fetcher);
    await expect.element(copyButton()).toBeEnabled();
    await expect.element(page.getByText('Or have it written here, free')).not.toBeInTheDocument();
  });

  it('turns Copy prompt quiet once the free path is opened, Send me a code taking the Ember', async () => {
    await openPage(profileOf(EXACT), worker().fetcher);
    await expect.element(copyButton()).toBeEnabled();
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await expect.element(copyButton()).not.toHaveClass('go');
    await expect.element(page.getByRole('button', { name: 'Send me a code' })).toHaveClass('go');
  });

  it('writes the reading through the Worker from the chart data, and keeps it as a free reading by its model', async () => {
    const profile = profileOf(EXACT);
    const free = worker();
    const { store } = await openPage(profile, free.fetcher);
    await askFree();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
    const [kept] = (await store.readings(profile.id)).filter((r) => r.state === 'kept');
    const sent = free.asked.find((a) => a.path === 'reading')?.body as { token: string; chart: PromptInput };
    expect([kept?.source, kept?.text, sent.token, buildPrompt(sent.chart) === kept?.prompt]).toEqual([
      { path: 'free', provider: 'anthropic', model: 'claude-opus-5-5' },
      `${READING}`,
      't.sig',
      true,
    ]);
  });

  it('says the kept reading was written free, naming its model', async () => {
    await openPage(profileOf(EXACT), worker().fetcher);
    await askFree();
    await expect.element(page.getByText(/written free by Claude Opus\s5\.5/)).toBeVisible();
  });

  it('keeps the model’s name on one line in the kept reading’s line (the finish review)', async () => {
    await openPage(profileOf(EXACT), worker().fetcher);
    await askFree();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
    expect(document.querySelector('#reading-page')?.textContent).toContain('written free by Claude Opus\u00a05.5');
  });

  it('names the model writing it, free, while it is written', async () => {
    await openPage(profileOf(EXACT), worker({ replies: [{ chunks: [words(READING)], holdOpen: true }] }).fetcher);
    await askFree();
    await expect.element(page.getByText('Being written by Claude Opus 5.5, free.')).toBeVisible();
  });

  it('goes back to the free path with the reading held when it couldn’t start, and writes it again', async () => {
    const profile = profileOf(EXACT);
    const free = worker({ replies: [{ refuse: { status: 502, kind: 'failed' } }, {}] });
    const { store } = await openPage(profile, free.fetcher);
    await askFree();
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('The reading couldn’t start. Try again: it stays held for you for 10 minutes.');
    await page.getByRole('button', { name: 'Write it again' }).click();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
    expect((await store.readings(profile.id)).filter((r) => r.state === 'kept')).toHaveLength(1);
  });

  it('comes back at the free path, Write it again in focus, when the reading couldn’t start (the motion review)', async () => {
    await openPage(profileOf(EXACT), worker({ replies: [{ refuse: { status: 502, kind: 'failed' } }] }).fetcher);
    await askFree();
    await expect.element(page.getByRole('button', { name: 'Write it again' })).toHaveFocus();
  });

  it('says so, and holds nothing, when the reading was already written', async () => {
    await openPage(profileOf(EXACT), worker({ replies: [{ refuse: { status: 409, kind: 'written' } }] }).fetcher);
    await askFree();
    await expect.element(page.getByRole('alert')).toHaveTextContent('This free reading has already been written.');
    await expect.element(page.getByRole('button', { name: 'Write it again' })).not.toBeInTheDocument();
  });

  it('offers only to keep a free reading stopped partway, as one is written once', async () => {
    await openPage(profileOf(EXACT), worker({ replies: [{ chunks: [words(READING)], holdOpen: true }] }).fetcher);
    await askFree();
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect
      .element(
        page.getByText('Stopped early, partway through the core. Keep it as it is: a free reading is written once.'),
      )
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Keep it' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Write it again' })).not.toBeInTheDocument();
  });

  it('holds the reading to be tried again when the visitor stops before its first words', async () => {
    await openPage(profileOf(EXACT), worker({ replies: [{ chunks: [], holdOpen: true }, {}] }).fetcher);
    await askFree();
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect.element(page.getByRole('button', { name: 'Write it again' })).toBeVisible();
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('Stopped before its first words. It stays held for you for 10 minutes.');
  });

  it('asks a free reading’s question through the Worker, with its token and the chart it was written from', async () => {
    const profile = profileOf(EXACT);
    const free = worker({ replies: [{}, { chunks: [words('Saturn waits.'), ENDED] }] });
    const { store } = await openPage(profile, free.fetcher);
    await askFree();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
    await page.getByRole('button', { name: 'Your questions', exact: true }).click();
    await page.getByRole('textbox', { name: 'Ask about this reading' }).fill('And Saturn?');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect.element(page.getByRole('main').getByText('Saturn waits.')).toBeVisible();
    const reading = free.asked.find((a) => a.path === 'reading')?.body as { chart: unknown };
    const asked = free.asked.find((a) => a.path === 'follow-up')?.body as Record<string, unknown>;
    const [kept] = (await store.readings(profile.id)).filter((r) => r.state === 'kept');
    expect([asked['token'], asked['chart'], asked['reading'], asked['question'], kept?.thread.length]).toEqual([
      't.sig',
      reading.chart,
      READING,
      'And Saturn?',
      2,
    ]);
  });

  it('counts a free reading’s questions left', async () => {
    const free = worker({ replies: [{}, { chunks: [words('Saturn waits.'), ENDED] }] });
    await openPage(profileOf(EXACT), free.fetcher);
    await askFree();
    await page.getByRole('button', { name: 'Your questions', exact: true }).click();
    await expect.element(page.getByText(/3 questions left\.$/)).toBeVisible();
    await page.getByRole('textbox', { name: 'Ask about this reading' }).fill('And Saturn?');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect.element(page.getByText(/2 questions left\.$/)).toBeVisible();
  });

  it('still asks free once the page is opened again, from what this device kept', async () => {
    const profile = profileOf(EXACT);
    const free = worker({ replies: [{}, { chunks: [words('Saturn waits.'), ENDED] }] });
    const first = await openPage(profile, free.fetcher);
    await askFree();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
    first.view.unmount();
    await openPage(profile, free.fetcher, first.store);
    await page.getByRole('button', { name: 'Your questions', exact: true }).click();
    await page.getByRole('textbox', { name: 'Ask about this reading' }).fill('And Saturn?');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect.element(page.getByRole('main').getByText('Saturn waits.')).toBeVisible();
    expect(free.asked.filter((a) => a.path === 'follow-up')).toHaveLength(1);
  });

  it('words a free question the Worker refused', async () => {
    const free = worker({ replies: [{}, { refuse: { status: 403, kind: 'no-more' } }] });
    await openPage(profileOf(EXACT), free.fetcher);
    await askFree();
    await page.getByRole('button', { name: 'Your questions', exact: true }).click();
    await page.getByRole('textbox', { name: 'Ask about this reading' }).fill('And Saturn?');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect.element(page.getByRole('alert')).toHaveTextContent('That was this reading’s last question.');
  });
});
