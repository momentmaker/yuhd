import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT, fakeEngine, NOW, profileOf, storeWith } from '../../lib/chart/testing';
import { KeyRing } from '../../lib/reading/own-key/keys';
import { SIGN_IN_ITEM, startSignIn } from '../../lib/reading/own-key/openrouter';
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
  options: {
    fetch: (request: Request, init?: RequestInit) => Promise<Response>;
    keys?: KeyRing;
    store?: ProfileStore;
    search?: string;
    hash?: string;
  },
) {
  const store = options.store ?? (await storeWith([profile]));
  const navigate = vi.fn();
  const replaceHash = vi.fn();
  await render(ReadingPage, {
    openStore: async () => store,
    engine: fakeEngine(),
    engineVersion: EXACT.engine.version,
    now: () => NOW,
    still: true,
    hash: () => options.hash ?? `#${profile.id}`,
    search: () => options.search ?? '',
    afterLoad: async () => {},
    meanings: () => {},
    copyText: async () => {},
    printPage: vi.fn(),
    navigate,
    download: vi.fn(),
    reload: vi.fn(),
    replaceHash,
    timeZone: 'UTC',
    keys: options.keys ?? new KeyRing(memoryStorage()),
    fetch: options.fetch,
  });
  return { store, navigate, replaceHash };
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

  it('names the reading being written in the running head, as it names a kept one', async () => {
    const profile = profileOf(EXACT);
    await openPage(profile, { fetch: anthropic({ chunks: [words(READING)], holdOpen: true }).fetcher });
    await withAKey();
    await write().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    await expect.poll(() => document.querySelector('.running')?.textContent?.trim()).toMatch(/ · The Deer$/);
  });

  it("keeps the visitor's question and voice when a refusal brings back the menu", async () => {
    const profile = profileOf(EXACT);
    await openPage(profile, { fetch: anthropic({ refuse: 429 }).fetcher });
    await expect.element(copyButton()).toBeEnabled();
    await page.getByRole('textbox', { name: /question of your own/i }).fill('Why now?');
    await page.getByText(/straight talk/i).click();
    await withAKey();
    await write().click();
    await expect.element(page.getByText(/out of credit/)).toBeVisible();
    await expect.element(page.getByRole('textbox', { name: /question of your own/i })).toHaveValue('Why now?');
    await expect.element(page.getByRole('radio', { name: /straight talk/i })).toBeChecked();
  });

  it('goes back to the menu, keeping nothing, when a reply ends with no words', async () => {
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile, { fetch: anthropic({ chunks: [ENDED] }).fetcher });
    await withAKey();
    await write().click();
    await expect
      .element(page.getByText('Anthropic couldn’t write this reading. Try again, or choose another model.'))
      .toBeVisible();
    expect((await store.readings(profile.id)).filter((r) => r.state === 'kept')).toEqual([]);
  });

  it('comes back at your own key, Write my reading in focus, when a reply ends with no words (a deferred minor)', async () => {
    // #given a provider whose reply ends before any words
    await openPage(profileOf(EXACT), { fetch: anthropic({ chunks: [ENDED] }).fetcher });
    await withAKey();
    // #when the visitor writes
    await write().click();
    // #then the page comes back where the visitor can try again, not at the menu's top
    await expect.element(write()).toHaveFocus();
  });

  it('keeps the whole of a finished reading, a stray open tag in it included', async () => {
    const stray =
      '# The Deer\n\n## The core\n\nA bracket ⟦ left open, and the rest of the reading after it, all of it.';
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile, { fetch: anthropic({ chunks: [words(stray), ENDED] }).fetcher });
    await withAKey();
    await write().click();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
    const [kept] = (await store.readings(profile.id)).filter((r) => r.state === 'kept');
    expect(kept?.text).toBe(stray);
  });

  it('puts focus on Keep it once a stopped reading waits, and says how it ended in a live line', async () => {
    const profile = profileOf(EXACT);
    await openPage(profile, { fetch: anthropic({ chunks: [words(READING)], holdOpen: true }).fetcher });
    await withAKey();
    await write().click();
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect.element(page.getByRole('status').filter({ hasText: 'Stopped early,' })).toBeVisible();
    await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Keep it');
  });

  it('keeps Stop and the tally on a phone screen while a long reading is written', async () => {
    await page.viewport(390, 700);
    const long = `# The Deer\n\n## The core\n\n${'You begin things, and others follow. '.repeat(30)}\n\n`.repeat(6);
    const profile = profileOf(EXACT);
    await openPage(profile, { fetch: anthropic({ chunks: [words(long)], holdOpen: true }).fetcher });
    await withAKey();
    await write().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    scrollTo(0, 0);
    await expect
      .poll(() => document.querySelector('.own-foot')?.getBoundingClientRect().bottom ?? 9999)
      .toBeLessThanOrEqual(innerHeight + 1);
  });

  it('opens the book being written at its top at once, never by a smooth scroll from the menu (the motion review)', async () => {
    // #given the menu scrolled down to Write my reading on a phone
    await page.viewport(390, 700);
    await openPage(profileOf(EXACT), { fetch: anthropic({ chunks: [words(READING)], holdOpen: true }).fetcher });
    await withAKey();
    write().element().scrollIntoView({ behavior: 'instant' });
    // #when the visitor writes the reading
    await write().click();
    // #then the book is at its top the moment its title takes the focus
    await expect.poll(() => document.activeElement?.tagName).toBe('H1');
    expect(scrollY).toBe(0);
  });

  it('on a phone, stops with the stopped foot in view at once, never by a long smooth scroll (the motion review)', async () => {
    // #given a long reading being written on a phone, read from its top
    await page.viewport(390, 700);
    const long = `# The Deer\n\n## The core\n\n${'You begin things, and others follow. '.repeat(30)}\n\n`.repeat(6);
    await openPage(profileOf(EXACT), { fetch: anthropic({ chunks: [words(long)], holdOpen: true }).fetcher });
    await withAKey();
    await write().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    scrollTo({ top: 0, behavior: 'instant' });
    // #when the visitor stops it
    await page.getByRole('button', { name: 'Stop' }).click();
    // #then Keep it has the focus and is on the screen in that same moment
    await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Keep it');
    expect((document.activeElement as HTMLElement).getBoundingClientRect().bottom).toBeLessThanOrEqual(innerHeight + 1);
  });

  it('gives the view one Ember while a pasted reading waits, a remembered key leading', async () => {
    const profile = profileOf(EXACT);
    const storage = memoryStorage();
    new KeyRing(storage).remember('anthropic', 'sk-ant-api03-test');
    const store = await storeWith([profile]);
    await store.setSetting('ownKey', { preset: 'anthropic', model: 'claude-opus-5-5' });
    await openPage(profile, { fetch: anthropic().fetcher, keys: new KeyRing(storage), store });
    await expect.element(page.getByText('Write it with your key')).toBeVisible();
    await page.getByRole('textbox', { name: 'The reading, pasted' }).fill('You begin things ⟦hd:type:manifestor⟧.');
    await page.getByRole('button', { name: 'Check it' }).click();
    await expect.element(page.getByRole('button', { name: 'Keep it' })).toBeVisible();
    expect([...document.querySelectorAll('.go')].map((b) => b.textContent?.trim())).toEqual(['Keep it']);
  });

  it('keeps a stopped reading once, however fast Keep it is pressed twice', async () => {
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile, {
      fetch: anthropic({ chunks: [words(READING)], holdOpen: true }).fetcher,
    });
    await withAKey();
    await write().click();
    await page.getByRole('button', { name: 'Stop' }).click();
    const keep = page.getByRole('button', { name: 'Keep it' });
    await expect.element(keep).toBeVisible();
    const button = keep.element() as HTMLButtonElement;
    button.click();
    button.click();
    await expect.element(page.getByText(/Stopped early: it ends partway/)).toBeVisible();
    expect((await store.readings(profile.id)).filter((r) => r.state === 'kept')).toHaveLength(1);
  });

  it('marks a reading kept stopped early as so in the printed keepsake too', async () => {
    const profile = profileOf(EXACT);
    await openPage(profile, { fetch: anthropic({ chunks: [words(READING)], holdOpen: true }).fetcher });
    await withAKey();
    await write().click();
    await page.getByRole('button', { name: 'Stop' }).click();
    await page.getByRole('button', { name: 'Keep it' }).click();
    await expect.element(page.getByText(/Stopped early: it ends partway/)).toBeVisible();
    expect(document.querySelector('.keepsake')?.textContent).toMatch(/stopped early/);
  });

  it("calls the reply off when another tab deletes the profile it's written for", async () => {
    const profile = profileOf(EXACT);
    const provider = anthropic({ chunks: [words(READING)], holdOpen: true });
    const { store } = await openPage(profile, { fetch: provider.fetcher });
    await withAKey();
    await write().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    await store.remove(profile.id);
    announce({ type: 'profiles-changed' });
    await expect
      .element(page.getByRole('heading', { level: 1, name: "There's no profile here to read." }))
      .toBeVisible();
    expect(provider.signals.at(-1)?.aborted).toBe(true);
  });

  it("keeps a reading stopped early, marked so, when the visitor leaves it for the contents' A new reading", async () => {
    // #given a reading stopped early, waiting to be kept or written again
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile, {
      fetch: anthropic({ chunks: [words(READING)], holdOpen: true }).fetcher,
    });
    await withAKey();
    await write().click();
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect.element(page.getByRole('button', { name: 'Keep it' })).toBeVisible();
    // #when the visitor presses A new reading
    await page.getByRole('button', { name: 'A new reading' }).click();
    // #then the menu opens, and the words paid for are kept, marked stopped early
    await expect.element(page.getByRole('heading', { level: 1, name: 'A new reading' })).toBeVisible();
    await expect
      .poll(async () => (await store.readings(profile.id)).filter((r) => r.state === 'kept').map((r) => r.stoppedEarly))
      .toEqual([true]);
  });

  it("draws the tally's mark count in Arc Light and a tag not in the chart in the error tone (comps decision 8)", async () => {
    // #given a reading being written with a tag in the chart and one not in it
    const text = `${READING}And one more ⟦jy:moon:sign:nowhere⟧. `;
    await openPage(profileOf(EXACT), { fetch: anthropic({ chunks: [words(text)], holdOpen: true }).fetcher });
    await withAKey();
    await write().click();
    await expect.element(page.getByText(/1 not found/)).toBeVisible();
    // #then each is drawn in its tone
    const tone = (value: string): string => {
      const probe = document.createElement('i');
      probe.style.color = value;
      document.body.append(probe);
      return getComputedStyle(probe).color;
    };
    const color = (selector: string): string | null => {
      const part = document.querySelector(selector);
      return part ? getComputedStyle(part).color : null;
    };
    expect([color('.tally b'), color('.tally em')]).toEqual([tone('var(--arc)'), tone('var(--error)')]);
  });

  it('lists Then and now dimmed among the pages to come while a reading is written (comps decision 8)', async () => {
    // #given a reading being written, its first page in
    await openPage(profileOf(EXACT), { fetch: anthropic({ chunks: [words(READING)], holdOpen: true }).fetcher });
    await withAKey();
    await write().click();
    await expect.element(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    // #then the contents end on the book's last page, still to come
    const coming = [...document.querySelectorAll('.contents .unwritten')].map((entry) => entry.firstChild?.textContent);
    expect(coming.at(-1)).toBe('Then and now');
  });

  it('says whose reading it is, in what voice and by what model, once it has stopped (comps decision 9)', async () => {
    await openPage(profileOf(EXACT), { fetch: anthropic({ chunks: [words(READING)], holdOpen: true }).fetcher });
    await withAKey();
    await write().click();
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect
      .element(
        page.getByText(
          /^A gentle reading of .+'s birth moment, written by Claude Opus 5\.5 with your Anthropic key\.$/,
        ),
      )
      .toBeVisible();
  });

  it("draws the Ember Pill's arrow on Keep it, as every Ember carries one", async () => {
    const profile = profileOf(EXACT);
    await openPage(profile, { fetch: anthropic({ chunks: [words(READING)], holdOpen: true }).fetcher });
    await withAKey();
    await write().click();
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect.element(page.getByRole('button', { name: 'Keep it' })).toBeVisible();
    expect(page.getByRole('button', { name: 'Keep it' }).element().querySelector('svg')).not.toBeNull();
  });

  it('draws the arrow on Write it again when a broken stream makes it the Ember', async () => {
    const broke = event('error', { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } });
    await openPage(profileOf(EXACT), { fetch: anthropic({ chunks: [words(READING), broke] }).fetcher });
    await withAKey();
    await write().click();
    await expect.element(page.getByRole('button', { name: 'Keep what came' })).toBeVisible();
    expect(page.getByRole('button', { name: 'Write it again' }).element().querySelector('svg')).not.toBeNull();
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
    await expect
      .element(page.getByText('Stopped early, partway through the core. Keep it as it is, or write it again.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Keep it' }).click();
    // #then it is kept as it was, marked stopped early, and its line says so
    await expect.element(page.getByText(/Stopped early: it ends partway through the core\./)).toBeVisible();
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

  describe('Connect OpenRouter', () => {
    /** A stand-in OpenRouter: its key exchange, and its models. */
    function openRouter() {
      const asked: Request[] = [];
      const fetcher = async (request: Request): Promise<Response> => {
        asked.push(request);
        if (request.url === 'https://openrouter.ai/api/v1/auth/keys') return Response.json({ key: 'sk-or-v1-new' });
        if (request.url === 'https://openrouter.ai/api/v1/models') {
          return Response.json({ data: [{ id: 'anthropic/claude-opus-5.5', name: 'Anthropic: Claude Opus 5.5' }] });
        }
        return new Response(null, { status: 404 });
      };
      return { fetcher, asked };
    }

    it("sends the visitor to OpenRouter's sign-in, coming back to this page, Remember carried", async () => {
      // #given OpenRouter chosen, and Remember ticked
      const profile = profileOf(EXACT);
      const { navigate } = await openPage(profile, { fetch: openRouter().fetcher });
      await expect.element(copyButton()).toBeEnabled();
      await page.getByRole('button', { name: 'OpenRouter', exact: true }).click();
      await page.getByRole('checkbox', { name: 'Remember on this device' }).click();
      // #when the visitor connects
      await page.getByRole('button', { name: 'Connect OpenRouter' }).click();
      // #then they go to OpenRouter's sign-in, which comes back to /reading, this profile and Remember kept for the return
      await expect.poll(() => navigate.mock.calls.length).toBe(1);
      const address = new URL(String(navigate.mock.calls[0]?.[0]));
      const pending = JSON.parse(sessionStorage.getItem(SIGN_IN_ITEM) ?? '{}');
      sessionStorage.removeItem(SIGN_IN_ITEM);
      expect([address.origin, address.searchParams.get('callback_url'), pending.profileId, pending.remember]).toEqual([
        'https://openrouter.ai',
        `${location.origin}/reading`,
        profile.id,
        true,
      ]);
    });

    it("comes back with a key: holds it, opens the profile it left from, and leads with OpenRouter's models", async () => {
      // #given a sign-in started from this profile, and OpenRouter sending the visitor back with a code and no # in the address
      const profile = profileOf(EXACT);
      await startSignIn(profile.id, `${location.origin}/reading`);
      const keys = new KeyRing(memoryStorage());
      const { replaceHash } = await openPage(profile, {
        fetch: openRouter().fetcher,
        keys,
        search: '?code=abc-123',
        hash: '',
      });
      // #then the key is held for the visit, the address names the profile and no code, and the section leads with the key
      await expect.element(page.getByText('OpenRouter · Anthropic: Claude Opus 5.5')).toBeVisible();
      expect([keys.key('openrouter'), keys.isRemembered('openrouter'), replaceHash.mock.calls[0]]).toEqual([
        'sk-or-v1-new',
        false,
        [`/reading#${profile.id}`],
      ]);
    });

    it('opens the menu, not the last kept reading, so the visitor sees the key connected', async () => {
      const profile = profileOf(EXACT);
      await startSignIn(profile.id, `${location.origin}/reading`);
      const store = await storeWith([profile]);
      await store.putReading(
        readingOf({ profileId: profile.id, text: '# An older reading\n\n## The core\n\nWords.', ids: [] }),
      );
      await openPage(profile, { fetch: openRouter().fetcher, store, search: '?code=abc-123', hash: '' });
      await expect.element(page.getByText('OpenRouter · Anthropic: Claude Opus 5.5')).toBeVisible();
    });

    it("carries the menu's choices to the sign-in and back, so the visitor needn't choose again", async () => {
      // #given a question chosen, a voice, one of their own, and OpenRouter connected from there
      const profile = profileOf(EXACT);
      const { navigate } = await openPage(profile, { fetch: openRouter().fetcher });
      await expect.element(copyButton()).toBeEnabled();
      await page.getByRole('button', { name: /^Your gifts/ }).click();
      await page.getByText(/straight talk/i).click();
      await page.getByRole('textbox', { name: /question of your own/i }).fill('Why now?');
      await page.getByRole('button', { name: 'OpenRouter', exact: true }).click();
      await page.getByRole('button', { name: 'Connect OpenRouter' }).click();
      await expect.poll(() => navigate.mock.calls.length).toBe(1);
      // #when OpenRouter sends the visitor back
      document.body.replaceChildren();
      await openPage(profile, { fetch: openRouter().fetcher, search: '?code=abc-123', hash: '' });
      // #then the menu holds the choices made before
      await expect.element(page.getByText('OpenRouter · Anthropic: Claude Opus 5.5')).toBeVisible();
      await expect.element(page.getByRole('button', { name: /^Your gifts/ })).toHaveAttribute('aria-pressed', 'true');
      await expect.element(page.getByRole('radio', { name: /straight talk/i })).toBeChecked();
      await expect.element(page.getByRole('textbox', { name: /question of your own/i })).toHaveValue('Why now?');
    });

    it('says so, and sends nothing, for a code this tab never asked for', async () => {
      const profile = profileOf(EXACT);
      const provider = openRouter();
      const { replaceHash } = await openPage(profile, { fetch: provider.fetcher, search: '?code=abc-123' });
      await expect.element(page.getByText('This sign-in didn’t start here. Connect OpenRouter again.')).toBeVisible();
      expect([provider.asked.filter((r) => r.url.endsWith('/auth/keys')), replaceHash.mock.calls[0]]).toEqual([
        [],
        [`/reading#${profile.id}`],
      ]);
    });
  });
});
