import '../../styles/global.css';
import { EngineError } from '@yuhd/engine/worker';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT, fakeEngine, NOW, profileOf, storeWith } from '../../lib/chart/testing';
import { KeyRing } from '../../lib/reading/own-key/keys';
import { readingOf } from '../../lib/reading/testing';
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

const event = (name: string, data: unknown): string => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const words = (text: string): string =>
  event('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } });
const ENDED = `${event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } })}${event('message_stop', { type: 'message_stop' })}`;
const ANSWER = 'Begin now: you inform, then act ⟦hd:type:manifestor⟧.';

/**
 * A stand-in Anthropic answering each question with these chunks, kept open after them when `holdOpen`, or refusing
 * with `refuse`'s status before a word.
 */
function anthropic(reply: { chunks?: string[]; holdOpen?: boolean; refuse?: number } = {}) {
  const sent: unknown[] = [];
  /** The signal each answer was asked for with: the visitor's Stop, or the page's own when it goes. */
  const signals: (AbortSignal | null | undefined)[] = [];
  const fetcher = async (request: Request, init?: RequestInit): Promise<Response> => {
    sent.push(await request.clone().json());
    signals.push(init?.signal);
    if (reply.refuse) {
      return Response.json(
        { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
        { status: reply.refuse },
      );
    }
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of reply.chunks ?? [words(ANSWER), ENDED]) controller.enqueue(encoder.encode(chunk));
        if (!reply.holdOpen) controller.close();
        init?.signal?.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')));
      },
    });
    return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
  };
  return { fetcher, sent, signals };
}

const KEPT = (profile: Profile) =>
  readingOf({
    profileId: profile.id,
    text: '# The Deer\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧.',
    prompt: 'the prompt',
    ids: ['hd:type:manifestor'],
    source: { path: 'own-key', provider: 'anthropic', model: 'claude-opus-5-5' },
  });

async function openReading(
  profile: Profile,
  options: {
    fetch: ReturnType<typeof anthropic>['fetcher'];
    keyHeld?: boolean;
    store?: ProfileStore;
    engine?: ReturnType<typeof fakeEngine>;
  },
) {
  const store = options.store ?? (await storeWith([profile]));
  if (!options.store) await store.putReading(KEPT(profile));
  const keys = new KeyRing(memoryStorage());
  if (options.keyHeld ?? true) keys.hold('anthropic', 'sk-ant-api03-test');
  const navigate = vi.fn();
  await render(ReadingPage, {
    openStore: async () => store,
    engine: options.engine ?? fakeEngine(),
    engineVersion: EXACT.engine.version,
    now: () => NOW,
    still: true,
    hash: () => `#${profile.id}`,
    search: () => '',
    afterLoad: async () => {},
    copyText: async () => {},
    printPage: vi.fn(),
    navigate,
    download: vi.fn(),
    reload: vi.fn(),
    replaceHash: vi.fn(),
    timeZone: 'UTC',
    keys,
    fetch: options.fetch,
  });
  await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
  await page.getByRole('button', { name: 'Your questions', exact: true }).click();
  return { store, navigate };
}

const box = () => page.getByRole('textbox', { name: 'Ask about this reading' });
const ask = () => page.getByRole('button', { name: 'Ask', exact: true });
/** The question left in the box. */
const asked = () => (box().element() as HTMLTextAreaElement).value;

describe("a reading's questions", () => {
  it('lists Your questions as the last page, after Then and now', async () => {
    await openReading(profileOf(EXACT), { fetch: anthropic().fetcher });
    await expect.element(page.getByRole('heading', { level: 2, name: 'Your questions' })).toBeVisible();
    const pages = [...document.querySelectorAll('.contents .sections button')].map((b) => b.textContent);
    expect(pages.slice(-2)).toEqual(['Then and now', 'Your questions']);
  });

  it('asks with the reading’s key, sending the prompt, the reading and the question, and keeps the answer in its thread', async () => {
    // #given a kept reading, its Anthropic key held
    const profile = profileOf(EXACT);
    const provider = anthropic();
    const { store } = await openReading(profile, { fetch: provider.fetcher });
    // #when the visitor asks a question
    await box().fill('And should I begin now?');
    await ask().click();
    // #then the answer is shown and kept, asked as the prompt, the reading, then the question
    await expect.poll(async () => (await store.readings(profile.id))[0]?.thread.length).toBe(2);
    // The printed keepsake, hidden on screen, says it too; the page's own line comes first.
    await expect.element(page.getByText('You asked, December 18').first()).toBeVisible();
    const [kept] = await store.readings(profile.id);
    const sent = provider.sent[0] as { messages: { role: string; content: string }[] };
    expect([kept?.thread.map((t) => [t.role, t.text]), sent.messages.map((m) => m.role)]).toEqual([
      [
        ['visitor', 'And should I begin now?'],
        ['reader', ANSWER],
      ],
      ['user', 'assistant', 'user'],
    ]);
    expect(sent.messages[0]?.content).toBe('the prompt');
  });

  it('sends the thread so far with the next question, its turns alternating', async () => {
    const profile = profileOf(EXACT);
    const provider = anthropic();
    await openReading(profile, { fetch: provider.fetcher });
    await box().fill('First?');
    await ask().click();
    await expect.element(box()).toHaveValue('');
    await box().fill('Second?');
    await ask().click();
    await expect.poll(() => provider.sent.length).toBe(2);
    const second = provider.sent[1] as { messages: { role: string }[] };
    expect(second.messages.map((m) => m.role)).toEqual(['user', 'assistant', 'user', 'assistant', 'user']);
  });

  it('keeps nothing of an answer the visitor stopped, and keeps the question in the box', async () => {
    const profile = profileOf(EXACT);
    const { store } = await openReading(profile, {
      fetch: anthropic({ chunks: [words('Begin ')], holdOpen: true }).fetcher,
    });
    await box().fill('And now?');
    await ask().click();
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect.element(ask()).toBeEnabled();
    await expect.element(box()).toHaveValue('And now?');
    expect((await store.readings(profile.id))[0]?.thread).toEqual([]);
  });

  it('says what went wrong under Ask when the provider refuses, keeping the question and nothing in the thread', async () => {
    const profile = profileOf(EXACT);
    const { store } = await openReading(profile, { fetch: anthropic({ refuse: 401 }).fetcher });
    await box().fill('And now?');
    await ask().click();
    await expect.element(page.getByText(/^Anthropic didn’t accept this key\./)).toBeVisible();
    expect([asked(), (await store.readings(profile.id))[0]?.thread]).toEqual(['And now?', []]);
  });

  it('keeps nothing of an answer that broke after its first words, and says why under Ask', async () => {
    // #given an answer that breaks after its first words, the provider overloaded
    const broke = event('error', { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } });
    const profile = profileOf(EXACT);
    const { store } = await openReading(profile, { fetch: anthropic({ chunks: [words('Begin '), broke] }).fetcher });
    await box().fill('And now?');
    await ask().click();
    // #then the problem is said, the question waits in the box, and the thread keeps its turns in pairs
    await expect.element(page.getByText('Anthropic couldn’t answer just now. Try again in a minute.')).toBeVisible();
    expect([asked(), (await store.readings(profile.id))[0]?.thread]).toEqual(['And now?', []]);
  });

  it('calls an answer off when the visitor opens another reading, keeping it on neither', async () => {
    // #given two kept readings, a question asked of the later one and its answer still coming
    const profile = profileOf(EXACT);
    const store = await storeWith([profile]);
    const earlier = readingOf({ profileId: profile.id, promptDate: '2026-12-10', text: '# Earlier\n\nYou wait.' });
    await store.putReading({ ...earlier, createdAt: '2026-12-10T10:00:00.000Z', keptAt: '2026-12-10T10:05:00.000Z' });
    await store.putReading(KEPT(profile));
    const provider = anthropic({ chunks: [words('Begin ')], holdOpen: true });
    await openReading(profile, { fetch: provider.fetcher, store });
    await box().fill('And now?');
    await ask().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    // #when the visitor opens the earlier reading
    await page.getByRole('button', { name: /^December 10, 2026/ }).click();
    await expect.element(page.getByRole('heading', { level: 1, name: 'Earlier' })).toBeVisible();
    // #then the answer's request was called off, and neither reading kept it
    const threads = (await store.readings(profile.id)).map((r) => r.thread);
    expect([provider.signals.at(-1)?.aborted, threads]).toEqual([true, [[], []]]);
  });

  it('calls an answer off and goes home when another tab forgets everything', async () => {
    const profile = profileOf(EXACT);
    const provider = anthropic({ chunks: [words('Begin ')], holdOpen: true });
    const { navigate } = await openReading(profile, { fetch: provider.fetcher });
    await box().fill('And now?');
    await ask().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    announce({ type: 'forgotten' });
    await expect.poll(() => navigate.mock.calls).toEqual([['/#forgotten']]);
    expect(provider.signals.at(-1)?.aborted).toBe(true);
  });

  it("says a reading can't be asked about here when this device couldn't rebuild the chart it was written for", async () => {
    // #given a reading with no IDs on a device whose engine can't start
    const engine = fakeEngine();
    engine.failNext(new EngineError('wasm-load-failed', 'blocked'));
    const profile = profileOf(EXACT, { envelope: null });
    const store = await storeWith([profile]);
    await store.putReading({ ...KEPT(profile), ids: null });
    await openReading(profile, { fetch: anthropic().fetcher, store, engine });
    // #then its last page says why Ask waits for good
    await expect.element(page.getByText(/so it can't be asked about here\.$/)).toBeVisible();
  });

  it('says how to ask when no key is held', async () => {
    await openReading(profileOf(EXACT), { fetch: anthropic().fetcher, keyHeld: false });
    await expect.element(page.getByText(/To ask, write with your own key/)).toBeVisible();
  });

  it('prints the questions and their answers in the keepsake, after the reading', async () => {
    const profile = profileOf(EXACT);
    const store = await storeWith([profile]);
    const answered = {
      ...KEPT(profile),
      thread: [
        { role: 'visitor' as const, text: 'What about Saturn?', at: '2026-12-18T00:06:00.000Z' },
        { role: 'reader' as const, text: 'You begin things ⟦hd:type:manifestor⟧.', at: '2026-12-18T00:06:20.000Z' },
      ],
    };
    await store.putReading(answered);
    await openReading(profile, { fetch: anthropic().fetcher, store });
    const keepsake = document.querySelector('.keepsake')?.textContent ?? '';
    expect([keepsake.includes('Your questions'), keepsake.includes('What about Saturn?')]).toEqual([true, true]);
  });
});
