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
const BROKE = event('error', { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A stand-in Anthropic whose answer the test finishes by hand, its first words sent at once. */
function handHeld() {
  const encoder = new TextEncoder();
  let stream: ReadableStreamDefaultController<Uint8Array> | null = null;
  const signals: (AbortSignal | null | undefined)[] = [];
  const fetcher = async (_request: Request, init?: RequestInit): Promise<Response> => {
    signals.push(init?.signal);
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        stream = controller;
        controller.enqueue(encoder.encode(words('Begin now ⟦hd:type:manifestor⟧. ')));
        init?.signal?.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')));
      },
    });
    return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
  };
  /** Ends the answer with these chunks; one already called off has nothing left to end. */
  const finish = (chunk: string): void => {
    try {
      stream?.enqueue(encoder.encode(chunk));
      stream?.close();
    } catch {
      // The answer was called off: its stream errored already.
    }
  };
  return { fetcher, finish, signals };
}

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
    meanings: () => {},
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

  it('calls an answer off and keeps nothing when the visitor deletes its reading meanwhile (the final review)', async () => {
    // #given an answer being written
    const profile = profileOf(EXACT);
    const provider = handHeld();
    const { store } = await openReading(profile, { fetch: provider.fetcher });
    await box().fill('And now?');
    await ask().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    // #when the visitor deletes the reading, and the answer would have ended
    await page.getByRole('button', { name: 'Then and now', exact: true }).click();
    await page.getByRole('button', { name: 'Delete this reading' }).click();
    await page.getByRole('button', { name: 'Yes, delete this reading' }).click();
    await expect.poll(async () => (await store.readings(profile.id)).length).toBe(0);
    provider.finish(ENDED);
    await sleep(300);
    // #then the answer was called off, and the reading stays deleted
    expect([provider.signals.at(-1)?.aborted, (await store.readings(profile.id)).length]).toEqual([true, 0]);
  });

  it('keeps nothing of an answer whose reading another tab deleted meanwhile', async () => {
    const profile = profileOf(EXACT);
    const provider = handHeld();
    const { store } = await openReading(profile, { fetch: provider.fetcher });
    await box().fill('And now?');
    await ask().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    const [reading] = await store.readings(profile.id);
    await store.removeReading(reading?.id ?? '');
    provider.finish(ENDED);
    await sleep(300);
    expect(await store.readings(profile.id)).toEqual([]);
  });

  it('calls an answer off when the visitor turns to A new reading', async () => {
    const profile = profileOf(EXACT);
    const provider = handHeld();
    const { store } = await openReading(profile, { fetch: provider.fetcher });
    await box().fill('And now?');
    await ask().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    await page.getByRole('button', { name: 'A new reading' }).click();
    await expect.element(page.getByRole('heading', { level: 1, name: 'A new reading' })).toBeVisible();
    provider.finish(ENDED);
    await sleep(300);
    expect([provider.signals.at(-1)?.aborted, (await store.readings(profile.id))[0]?.thread]).toEqual([true, []]);
  });

  it('keeps the question in the box when its answer fails after the visitor turned a page and back', async () => {
    const provider = handHeld();
    await openReading(profileOf(EXACT), { fetch: provider.fetcher });
    await box().fill('And now?');
    await ask().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    await page.getByRole('button', { name: 'Then and now', exact: true }).click();
    await page.getByRole('button', { name: 'Your questions', exact: true }).click();
    provider.finish(BROKE);
    await expect.element(page.getByText('Anthropic couldn’t answer just now. Try again in a minute.')).toBeVisible();
    expect(asked()).toBe('And now?');
  });

  it('keeps a question typed but not asked across a page turn', async () => {
    await openReading(profileOf(EXACT), { fetch: handHeld().fetcher });
    await box().fill('A long question I am still writing');
    await page.getByRole('button', { name: 'Then and now', exact: true }).click();
    await page.getByRole('button', { name: 'Your questions', exact: true }).click();
    expect(asked()).toBe('A long question I am still writing');
  });

  it('turns no page for a sideways drag that starts in the question box', async () => {
    await openReading(profileOf(EXACT), { fetch: handHeld().fetcher });
    await box().fill('A question I am still writing');
    const field = box().element();
    const touch = (type: string, x: number) =>
      field.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', clientX: x, clientY: 300, bubbles: true }));
    touch('pointerdown', 120);
    touch('pointerup', 260);
    await sleep(200);
    expect([document.querySelector('#reading-page h2')?.textContent, asked()]).toEqual([
      'Your questions',
      'A question I am still writing',
    ]);
  });

  it("draws an unchecked reading's answers as unchecked, never as not in your chart, and prints them", async () => {
    // #given a reading with no IDs and a question answered, on a device whose engine can't start
    const engine = fakeEngine();
    engine.failNext(new EngineError('wasm-load-failed', 'blocked'));
    const profile = profileOf(EXACT, { envelope: null });
    const store = await storeWith([profile]);
    await store.putReading({
      ...KEPT(profile),
      ids: null,
      thread: [
        { role: 'visitor', text: 'What about Saturn?', at: '2026-12-18T00:06:00.000Z' },
        { role: 'reader', text: 'You begin things ⟦hd:type:manifestor⟧.', at: '2026-12-18T00:06:20.000Z' },
      ],
    });
    await openReading(profile, { fetch: handHeld().fetcher, store, engine });
    await expect.element(page.getByText('What about Saturn?').first()).toBeVisible();
    // #then its marks are quiet rings, none flagged, and the keepsake carries the question
    const marks = [...document.querySelectorAll('#reading-page .prose .pt')].map((mark) =>
      mark.classList.contains('unchecked'),
    );
    const flags = document.querySelectorAll('#reading-page .prose .flag').length;
    const keepsake = document.querySelector('.keepsake')?.textContent ?? '';
    expect([marks, flags, keepsake.includes('What about Saturn?')]).toEqual([[true], 0, true]);
  });

  it('moves nothing between an answer ending and its being kept', async () => {
    // #given an answer being written, and a store slow to keep it
    const profile = profileOf(EXACT);
    const memory = await storeWith([profile]);
    await memory.putReading(KEPT(profile));
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let putting = false;
    const store: ProfileStore = {
      ...memory,
      putReading: async (reading) => {
        putting = true;
        await gate;
        await memory.putReading(reading);
      },
    };
    const provider = handHeld();
    await openReading(profile, { fetch: provider.fetcher, store });
    await box().fill('And now?');
    await ask().click();
    await expect.poll(() => document.querySelector('#reading-page')?.textContent?.includes('Begin now')).toBe(true);
    const top = box().element().getBoundingClientRect().top;
    // #when the answer ends while its keeping is on its way
    provider.finish(ENDED);
    await expect.poll(() => putting).toBe(true);
    await sleep(100);
    const shown = document.querySelector('#reading-page')?.textContent?.includes('Begin now');
    const moved = Math.round(box().element().getBoundingClientRect().top - top);
    release();
    // #then the answer stayed where it was, and so did the box
    await expect.element(box()).toHaveValue('');
    expect([shown, moved]).toEqual([true, 0]);
  });

  it("says an answer that ran out of room wasn't kept, in its own words, never as the provider being busy", async () => {
    const cut = `${event('message_delta', { type: 'message_delta', delta: { stop_reason: 'max_tokens' } })}${event('message_stop', { type: 'message_stop' })}`;
    await openReading(profileOf(EXACT), { fetch: anthropic({ chunks: [words('Begin '), cut] }).fetcher });
    await box().fill('And now?');
    await ask().click();
    await expect
      .element(page.getByText(/^The answer ran out of room before its end, so it wasn’t kept\./))
      .toBeVisible();
  });

  it('says how to ask when no key is held', async () => {
    await openReading(profileOf(EXACT), { fetch: anthropic().fetcher, keyHeld: false });
    await expect
      .element(page.getByText(/^To ask, paste your own key for a provider under A new reading/))
      .toBeVisible();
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
