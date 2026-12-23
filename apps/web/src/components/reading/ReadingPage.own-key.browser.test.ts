import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT, fakeEngine, NOW, profileOf, storeWith } from '../../lib/chart/testing';
import { KeyRing } from '../../lib/reading/own-key/keys';
import { announce } from '../../lib/storage/device';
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

/** A stand-in Anthropic: its models, and a reply streamed in these chunks, kept open after them when `holdOpen`. */
function anthropic(reply: { chunks?: string[]; holdOpen?: boolean; refuse?: number } = {}) {
  const asked: Request[] = [];
  /** The signal each reply was asked for with: the visitor's Stop, or the page's own when it goes. */
  const signals: (AbortSignal | null | undefined)[] = [];
  const fetcher = async (request: Request, init?: RequestInit): Promise<Response> => {
    asked.push(request);
    if (request.url.endsWith('/messages')) signals.push(init?.signal);
    if (request.url.endsWith('/models?limit=1000')) {
      return Response.json({
        data: [{ type: 'model', id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5', max_tokens: 128000 }],
      });
    }
    if (reply.refuse) {
      return Response.json(
        { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
        { status: reply.refuse },
      );
    }
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of reply.chunks ?? [words(READING), ENDED]) controller.enqueue(encoder.encode(chunk));
        if (!reply.holdOpen) controller.close();
        init?.signal?.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')));
      },
    });
    return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
  };
  return { fetcher, asked, signals };
}

async function openPage(
  profile: Profile,
  options: { fetch: ReturnType<typeof anthropic>['fetcher']; keys?: KeyRing; store?: ProfileStore },
) {
  const store = options.store ?? (await storeWith([profile]));
  const navigate = vi.fn();
  await render(ReadingPage, {
    openStore: async () => store,
    engine: fakeEngine(),
    engineVersion: EXACT.engine.version,
    now: () => NOW,
    still: true,
    hash: () => `#${profile.id}`,
    afterLoad: async () => {},
    copyText: async () => {},
    printPage: vi.fn(),
    navigate,
    download: vi.fn(),
    reload: vi.fn(),
    replaceHash: vi.fn(),
    timeZone: 'UTC',
    keys: options.keys ?? new KeyRing(memoryStorage()),
    fetch: options.fetch,
  });
  return { store, navigate };
}

const copyButton = () => page.getByRole('button', { name: 'Copy prompt' });
const write = () => page.getByRole('button', { name: 'Write my reading' });

/** Chooses Anthropic, pastes a key, and waits for its models, as a visitor does before writing. */
async function withAKey(): Promise<void> {
  await expect.element(copyButton()).toBeEnabled();
  await page.getByRole('button', { name: 'Anthropic', exact: true }).click();
  await page.getByLabelText('Your Anthropic key').fill('sk-ant-api03-test');
  await expect.element(page.getByRole('button', { name: /^Model: Claude Opus 5\.5/ })).toBeVisible();
}

describe('the reading page, with your own key', () => {
  it("turns Copy prompt quiet once a key's models are listed, Write my reading taking the Ember", async () => {
    const profile = profileOf(EXACT);
    await openPage(profile, { fetch: anthropic().fetcher });
    await withAKey();
    await expect.element(copyButton()).not.toHaveClass('go');
    await expect.element(write()).toHaveClass('go');
  });

  it('writes the reading with the key, the prompt as the one user turn, and keeps it as written by the model', async () => {
    // #given a profile and a stand-in Anthropic that streams a short reading
    const profile = profileOf(EXACT);
    const provider = anthropic();
    const { store } = await openPage(profile, { fetch: provider.fetcher });
    await withAKey();
    // #when the visitor writes it
    await write().click();
    // #then the reading is kept and opened, written with the key from the prompt yuhd made
    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
    const [kept] = (await store.readings(profile.id)).filter((r) => r.state === 'kept');
    const sent = await provider.asked
      .find((r) => r.url.endsWith('/messages'))
      ?.clone()
      .json();
    expect([
      kept?.source,
      kept?.stoppedEarly,
      kept?.text,
      sent?.messages.length,
      sent?.messages[0].content === kept?.prompt,
    ]).toEqual([{ path: 'own-key', provider: 'anthropic', model: 'claude-opus-5-5' }, false, READING, 1, true]);
  });

  it('fills the book as the words arrive, with the tally and Stop at its foot', async () => {
    const profile = profileOf(EXACT);
    await openPage(profile, { fetch: anthropic({ chunks: [words(READING)], holdOpen: true }).fetcher });
    await withAKey();
    await write().click();
    await expect.element(page.getByText('Being written by Claude Opus 5.5, with your Anthropic key.')).toBeVisible();
    await expect.element(page.getByText(/7 words · 1 mark · all in your chart/)).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
  });

  it('stops when asked, and keeps what came, marked stopped early', async () => {
    // #given a reading still being written
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile, {
      fetch: anthropic({ chunks: [words(READING)], holdOpen: true }).fetcher,
    });
    await withAKey();
    await write().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    // #when the visitor stops it and keeps it
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect.element(page.getByText('Stopped early. Keep it as it is, or write it again.')).toBeVisible();
    await page.getByRole('button', { name: 'Keep it' }).click();
    // #then it is kept as it was, marked stopped early, and its line says so
    await expect.element(page.getByText(/Stopped early: it ends partway through “The core”\./)).toBeVisible();
    const [kept] = (await store.readings(profile.id)).filter((r) => r.state === 'kept');
    expect([kept?.stoppedEarly, kept?.text]).toEqual([true, READING]);
  });

  it('takes the visitor back to the menu with the problem said, when the provider refuses before a word', async () => {
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile, { fetch: anthropic({ refuse: 401 }).fetcher });
    await withAKey();
    await write().click();
    await expect.element(page.getByText(/^Anthropic didn’t accept this key\./)).toBeVisible();
    expect((await store.readings(profile.id)).filter((r) => r.state === 'kept')).toEqual([]);
  });

  it('keeps the words that came before a stream broke, when the visitor keeps what came', async () => {
    // #given a reply that breaks after its first words, the provider overloaded
    const broke = event('error', { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } });
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile, { fetch: anthropic({ chunks: [words(READING), broke] }).fetcher });
    await withAKey();
    await write().click();
    // #then the problem is said under the words, and keeping them keeps them marked stopped early
    await expect.element(page.getByText('Anthropic couldn’t answer just now. Try again in a minute.')).toBeVisible();
    await page.getByRole('button', { name: 'Keep what came' }).click();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
    const [kept] = (await store.readings(profile.id)).filter((r) => r.state === 'kept');
    expect(kept?.stoppedEarly).toBe(true);
  });

  it('stops the reading and goes home when another tab forgets everything', async () => {
    // #given a reading still being written
    const profile = profileOf(EXACT);
    const provider = anthropic({ chunks: [words(READING)], holdOpen: true });
    const { navigate } = await openPage(profile, { fetch: provider.fetcher });
    await withAKey();
    await write().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    // #when another tab forgets everything
    announce({ type: 'forgotten' });
    // #then this tab goes home, and the reply's request was called off
    await expect.poll(() => navigate.mock.calls).toEqual([['/#forgotten']]);
    expect(provider.signals.at(-1)?.aborted).toBe(true);
  });

  it("leads the menu's foot on a later visit with the key remembered and the model last chosen", async () => {
    // #given a key remembered on this device, and the choice made last time
    const profile = profileOf(EXACT);
    const storage = memoryStorage();
    new KeyRing(storage).remember('anthropic', 'sk-ant-api03-test');
    const store = await storeWith([profile]);
    await store.setSetting('ownKey', { preset: 'anthropic', model: 'claude-opus-5-5' });
    // #when the page opens
    await openPage(profile, { fetch: anthropic().fetcher, keys: new KeyRing(storage), store });
    // #then it leads with the key, and its Write my reading is the Ember
    await expect.element(page.getByText('Write it with your key')).toBeVisible();
    await expect.element(page.getByText('Anthropic · Claude Opus 5.5')).toBeVisible();
    await expect.element(write()).toHaveClass('go');
  });
});
