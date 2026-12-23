import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { Model } from '../../lib/reading/own-key/adapter';
import { KEYS_ITEM, KeyRing } from '../../lib/reading/own-key/keys';
import type { ListedModels } from '../../lib/reading/own-key/models';
import type { Preset } from '../../lib/reading/own-key/presets';
import type { Problem } from '../../lib/reading/own-key/problems';
import OwnKey from './OwnKey.svelte';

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

const CLAUDE: Model[] = [
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', maxOutput: 128000 },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5' },
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5' },
];

type Options = {
  quiet?: boolean;
  leading?: boolean;
  problem?: { preset: string; problem: Problem } | null;
  listed?: ListedModels;
  storage?: Storage;
  choice?: { preset: string; model: string } | null;
};

async function section(options: Options = {}) {
  const storage = options.storage ?? memoryStorage();
  const ring = new KeyRing(storage);
  const lists: { preset: string; key: string }[] = [];
  const list = vi.fn(async (preset: Preset, key: string) => {
    lists.push({ preset: preset.id, key });
    return options.listed ?? { ok: true as const, models: CLAUDE };
  });
  const onwrite = vi.fn();
  const onconnect = vi.fn();
  const onchoose = vi.fn();
  const onready = vi.fn();
  const view = await render(OwnKey, {
    ring,
    choice: options.choice ?? null,
    list,
    ready: true,
    leading: options.leading ?? false,
    problem: options.problem ?? null,
    quiet: options.quiet ?? false,
    onready,
    onwrite,
    onconnect,
    onchoose,
  });
  return { view, ring, storage, lists, onwrite, onconnect, onchoose, onready };
}

const keyField = () => page.getByLabelText('Your Anthropic key');
const write = () => page.getByRole('button', { name: 'Write my reading' });
const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();

describe('your own key, in the menu', () => {
  it('folds to its providers until one is chosen: the eight hosted, then the two on this computer', async () => {
    await section();
    const names = [...document.querySelectorAll('.providers button')].map((b) => b.textContent);
    expect([names, keyField().elements().length]).toEqual([
      ['Anthropic', 'OpenAI', 'OpenRouter', 'DeepSeek', 'Gemini', 'Mistral', 'Groq', 'xAI', 'Ollama', 'LM Studio'],
      0,
    ]);
  });

  it('names the chosen provider in its data note, and asks for its key, with where to make one', async () => {
    await section();
    await choose('Anthropic');
    await expect
      .element(
        page.getByText(
          "Your browser sends the prompt straight to Anthropic. yuhd's server never sees your key or your chart.",
        ),
      )
      .toBeVisible();
    await expect
      .element(page.getByRole('link', { name: /Make one at platform\.claude\.com/ }))
      .toHaveAttribute('href', 'https://platform.claude.com/keys/api-keys');
    await expect.element(write()).toBeDisabled();
  });

  it('holds a pasted key for the visit, lists its models, the recommended first, and takes the Ember', async () => {
    // #given Anthropic chosen
    const { ring, storage, lists, onready } = await section();
    await choose('Anthropic');
    // #when a key is pasted
    await keyField().fill('sk-ant-api03-test');
    // #then the key is held, its models listed, and Write my reading is the one Ember
    await expect.element(page.getByRole('button', { name: /^Model: Claude Opus 5\.5/ })).toBeVisible();
    expect([ring.key('anthropic'), storage.getItem(KEYS_ITEM), lists, onready.mock.lastCall]).toEqual([
      'sk-ant-api03-test',
      null,
      [{ preset: 'anthropic', key: 'sk-ant-api03-test' }],
      [true],
    ]);
    await expect.element(write()).toHaveClass('go');
  });

  it("refuses a pasted key that can't be one, and asks the provider nothing", async () => {
    const { lists } = await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant api03');
    await expect
      .element(page.getByText('That doesn’t look like a key. Copy it again from the provider’s page.'))
      .toBeVisible();
    expect(lists).toEqual([]);
  });

  it('remembers the key on this device when asked, with its warning, and holds it only for the visit when unticked', async () => {
    const { storage } = await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-test');
    await expect.element(page.getByRole('button', { name: /^Model: / })).toBeVisible();
    await page.getByRole('checkbox', { name: 'Remember on this device' }).click();
    await expect
      .element(
        page.getByText(/Anyone using this browser can use it, and any script running on this site could read it/),
      )
      .toBeVisible();
    const remembered = storage.getItem(KEYS_ITEM);
    await page.getByRole('checkbox', { name: 'Remember on this device' }).click();
    expect([remembered, storage.getItem(KEYS_ITEM)]).toEqual([
      JSON.stringify({ anthropic: 'sk-ant-api03-test' }),
      null,
    ]);
  });

  it('draws the chosen model as a control that opens: a rule in Ink 3 and a caret that turns (the finish review)', async () => {
    // #given a key in, its models listed
    await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-test');
    const trigger = page.getByRole('button', { name: /^Model: / });
    await expect.element(trigger).toBeVisible();
    const ink3 = document.createElement('i');
    ink3.style.color = 'var(--ink-3)';
    document.body.append(ink3);
    const caret = () => trigger.element().querySelector('svg.caret');
    const closed = caret() ? getComputedStyle(caret() as Element).transform : null;
    // #when the visitor opens the list
    await trigger.click();
    // #then the trigger has a caret that turned, over a rule in Ink 3
    await expect.poll(() => (caret() ? getComputedStyle(caret() as Element).transform : null)).not.toBe(closed);
    const rule = getComputedStyle(trigger.element());
    expect([closed, rule.borderBottomStyle, rule.borderBottomWidth, rule.borderBottomColor]).toEqual([
      'none',
      'solid',
      '1px',
      getComputedStyle(ink3).color,
    ]);
  });

  it("draws the caret large enough to read beside the model's name, in Ink 2 (the finish review)", async () => {
    await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-test');
    const trigger = page.getByRole('button', { name: /^Model: / });
    await expect.element(trigger).toBeVisible();
    const ink2 = document.createElement('i');
    ink2.style.color = 'var(--ink-2)';
    document.body.append(ink2);
    const caret = trigger.element().querySelector('svg.caret') as SVGElement;
    expect([caret.getBoundingClientRect().width >= 12, getComputedStyle(caret).color]).toEqual([
      true,
      getComputedStyle(ink2).color,
    ]);
  });

  it("sets OpenRouter's paste path apart from Connect's line, a second way in (the finish review)", async () => {
    await section();
    await choose('OpenRouter');
    const note = page.getByText(/^Sign in there and come back with a key/).element();
    const label = page.getByText('Or paste an OpenRouter key').element();
    expect(label.getBoundingClientRect().top - note.getBoundingClientRect().bottom).toBeGreaterThanOrEqual(40);
  });

  it("keeps the model it shows once a key's models are listed, so a remembered key leads the next visit", async () => {
    // #given a key pasted, no model picked
    const { onchoose } = await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-test');
    // #then the provider and the model it shows are kept as the choice
    await expect.poll(() => onchoose.mock.calls.at(-1)?.[0]).toEqual({ preset: 'anthropic', model: 'claude-opus-5-5' });
  });

  it("marks the provider's key page as opening elsewhere, as the chat links are", async () => {
    await section();
    await choose('Anthropic');
    const link = page.getByRole('link', { name: /^Make one at platform\.claude\.com/ });
    await expect.element(link).toBeVisible();
    expect(link.element().querySelector('svg')).not.toBeNull();
  });

  it("keeps the visitor's stored choice when they only look at another provider's models (the final review)", async () => {
    const { onchoose } = await section({ choice: { preset: 'anthropic', model: 'claude-sonnet-5-5' } });
    await choose('Ollama');
    await expect.element(page.getByRole('button', { name: /^Model: / })).toBeVisible();
    expect(onchoose).not.toHaveBeenCalled();
  });

  it('keeps the model it shows back from the OpenRouter sign-in, none chosen yet', async () => {
    const storage = memoryStorage();
    new KeyRing(storage).remember('openrouter', 'sk-or-v1-test');
    const { onchoose } = await section({ storage, choice: { preset: 'openrouter', model: '' } });
    await expect
      .poll(() => onchoose.mock.calls.at(-1)?.[0])
      .toEqual({ preset: 'openrouter', model: 'claude-opus-5-5' });
  });

  it('lets the visitor choose another model, keeping the choice', async () => {
    const { onchoose } = await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-test');
    await page.getByRole('button', { name: /^Model: / }).click();
    await page.getByRole('button', { name: /^Claude Sonnet 5\.5/ }).click();
    await expect.element(page.getByRole('button', { name: /^Model: Claude Sonnet 5\.5/ })).toBeVisible();
    expect(onchoose).toHaveBeenLastCalledWith({ preset: 'anthropic', model: 'claude-sonnet-5-5' });
  });

  it('asks for the reading with the provider, the model and the key', async () => {
    const { onwrite } = await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-test');
    await write().click();
    expect(onwrite).toHaveBeenCalledOnce();
    const [asked] = onwrite.mock.lastCall ?? [];
    expect([asked.preset.id, asked.model.id, asked.key]).toEqual(['anthropic', 'claude-opus-5-5', 'sk-ant-api03-test']);
  });

  it("says a provider's refusal of the list in plain words, the key's field marked", async () => {
    await section({ listed: { ok: false, problem: { kind: 'key', said: 'invalid x-api-key' } } });
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-wrong');
    await expect
      .element(
        page.getByText(
          /Anthropic didn’t accept this key\. Check it, or make a new one at platform\.claude\.com\/keys\/api-keys\./,
        ),
      )
      .toBeVisible();
    await expect.element(keyField()).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows what went wrong with the last reading under Write my reading, the model list opened for a model it lacks', async () => {
    const storage = memoryStorage();
    new KeyRing(storage).remember('anthropic', 'sk-ant-api03-test');
    await section({
      storage,
      choice: { preset: 'anthropic', model: 'claude-opus-5-5' },
      problem: { preset: 'anthropic', problem: { kind: 'model', said: null } },
    });
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('Anthropic has no model called claude-opus-5-5 that this key can use. Choose another.');
    await expect.element(page.getByRole('group', { name: 'Models this key can use' })).toBeVisible();
  });

  it('leads, once a key is held, with the provider and model in a line, and forgets the key when asked', async () => {
    // #given a key remembered from an earlier visit, and the choice made then
    const storage = memoryStorage();
    new KeyRing(storage).remember('anthropic', 'sk-ant-api03-test');
    const { ring } = await section({
      storage,
      leading: true,
      choice: { preset: 'anthropic', model: 'claude-opus-5-5' },
    });
    // #then it leads with the provider and model, Write my reading the Ember
    await expect.element(page.getByText('Write it with your key')).toBeVisible();
    await expect.element(page.getByText('Anthropic · Claude Opus 5.5')).toBeVisible();
    await expect.element(write()).toHaveClass('go');
    // #when the visitor forgets the key
    await page.getByRole('button', { name: 'Forget it' }).click();
    // #then it is gone from the device, and the key's field asks again
    expect(ring.key('anthropic')).toBeUndefined();
    await expect.element(keyField()).toBeVisible();
  });

  it('asks a server on this computer for its models with no key, with its start line and the browser’s rules', async () => {
    const { lists } = await section({ listed: { ok: true, models: [{ id: 'llama3.3:70b', name: 'llama3.3:70b' }] } });
    await choose('Ollama');
    await expect.element(page.getByText(/OLLAMA_ORIGINS=https:\/\/yuhd\.com/)).toBeVisible();
    await expect.element(page.getByText(/Safari can’t reach them at all/)).toBeVisible();
    await expect.element(page.getByRole('button', { name: /^Model: llama3\.3:70b/ })).toBeVisible();
    expect([lists, document.querySelectorAll('input[type="password"]').length]).toEqual([
      [{ preset: 'ollama', key: '' }],
      0,
    ]);
  });

  it('connects OpenRouter with no key to copy, carrying the visitor’s Remember', async () => {
    const { onconnect } = await section();
    await choose('OpenRouter');
    await expect
      .element(page.getByText(/It starts with a \$5 spending cap, which you can change on OpenRouter’s page\./))
      .toBeVisible();
    await page.getByRole('checkbox', { name: 'Remember on this device' }).click();
    await page.getByRole('button', { name: 'Connect OpenRouter' }).click();
    expect(onconnect).toHaveBeenCalledWith(true);
  });

  it('takes only a pasted OpenRouter key where the page offers no sign-in', async () => {
    await render(OwnKey, {
      ring: new KeyRing(memoryStorage()),
      choice: null,
      list: vi.fn(async () => ({ ok: true as const, models: CLAUDE })),
      ready: true,
      leading: false,
      problem: null,
      onready: vi.fn(),
      onwrite: vi.fn(),
      onchoose: vi.fn(),
    });
    await choose('OpenRouter');
    await expect.element(page.getByLabelText('Or paste an OpenRouter key')).toBeVisible();
    expect(page.getByRole('button', { name: 'Connect OpenRouter' }).elements()).toHaveLength(0);
  });

  it("gives Write my reading the Ember's own look once it can write, as the site's style sheet draws it", async () => {
    await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-test');
    await expect.element(write()).toHaveClass('go');
    // The Ember's background eases in over 0.2 s as the class lands.
    await expect.poll(() => getComputedStyle(write().element()).backgroundColor).toBe('rgb(242, 166, 90)');
  });

  it("says a local server's start line once: the problem that repeats it takes the note's place", async () => {
    await section({ listed: { ok: false, problem: { kind: 'unreachable', said: null } } });
    await choose('Ollama');
    await expect
      .poll(() => [...document.querySelectorAll('[role="alert"]')].map((a) => a.textContent))
      .toEqual([expect.stringMatching(/^Can’t reach Ollama\./)]);
    expect((document.body.textContent ?? '').split('OLLAMA_ORIGINS').length - 1).toBe(1);
  });

  it("shows the last reading's problem only for its own provider, and drops it once the key changes", async () => {
    const storage = memoryStorage();
    new KeyRing(storage).remember('anthropic', 'sk-ant-api03-test');
    const limit = { preset: 'anthropic', problem: { kind: 'limit', said: null } } as const;
    await section({ storage, choice: { preset: 'anthropic', model: 'claude-opus-5-5' }, problem: limit });
    await expect.element(page.getByText(/says this key is out of credit/)).toBeVisible();
    await choose('OpenAI');
    expect(page.getByRole('alert').elements()).toHaveLength(0);
    await choose('Anthropic');
    await page.getByLabelText('Your Anthropic key').fill('sk-ant-api03-other');
    await expect.element(page.getByRole('button', { name: /^Model: / })).toBeVisible();
    expect(page.getByRole('alert').elements()).toHaveLength(0);
  });

  it('gives up the Ember while a pasted reading waits to be kept, so the view has one', async () => {
    const storage = memoryStorage();
    new KeyRing(storage).remember('anthropic', 'sk-ant-api03-test');
    await section({ storage, leading: true, quiet: true, choice: { preset: 'anthropic', model: 'claude-opus-5-5' } });
    await expect.element(write()).toBeEnabled();
    await expect.element(write()).not.toHaveClass('go');
  });

  it('asks for the key again after Forget it, and says so when another tab forgot it first', async () => {
    // #given a key remembered and leading
    const storage = memoryStorage();
    new KeyRing(storage).remember('anthropic', 'sk-ant-api03-test');
    const { ring, onwrite } = await section({
      storage,
      leading: true,
      choice: { preset: 'anthropic', model: 'claude-opus-5-5' },
    });
    await expect.element(write()).toHaveClass('go');
    // #when another tab forgets it, and the visitor writes
    ring.forget('anthropic');
    await write().click();
    // #then nothing is asked, the key's field is back with a line saying why, and focus is in it
    await expect.element(page.getByText('This key is no longer kept here. Paste it again.')).toBeVisible();
    await expect.element(keyField()).toHaveAttribute('placeholder', 'Paste it here');
    expect([onwrite.mock.calls.length, document.activeElement === keyField().element()]).toEqual([0, true]);
  });

  it("falls back from the leading line to the key's field when the key was rejected, so it can be changed", async () => {
    const storage = memoryStorage();
    new KeyRing(storage).remember('anthropic', 'sk-ant-api03-test');
    const rejected = { preset: 'anthropic', problem: { kind: 'key', said: null } } as const;
    await section({
      storage,
      leading: true,
      problem: rejected,
      choice: { preset: 'anthropic', model: 'claude-opus-5-5' },
    });
    await expect.element(keyField()).toHaveAttribute('aria-invalid', 'true');
  });

  it('returns focus to the model once one is chosen, and ties the Remember warning to its box', async () => {
    await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-test');
    await page.getByRole('button', { name: /^Model: / }).click();
    await page.getByRole('button', { name: /^Claude Sonnet 5\.5/ }).click();
    await expect.poll(() => document.activeElement?.textContent).toMatch(/Claude Sonnet 5\.5/);
    const box = page.getByRole('checkbox', { name: 'Remember on this device' });
    await box.click();
    await expect.element(box).toHaveAccessibleDescription(/Anyone using this browser can use it/);
  });

  it('waits for the visitor before asking a local server for its models, so no browser prompt comes unasked', async () => {
    const { lists } = await section({
      choice: { preset: 'ollama', model: 'llama3.3:70b' },
      listed: { ok: true, models: [{ id: 'llama3.3:70b', name: 'llama3.3:70b' }] },
    });
    await expect.element(page.getByRole('button', { name: 'Ask Ollama for its models' })).toBeVisible();
    expect(lists).toEqual([]);
    await page.getByRole('button', { name: 'Ask Ollama for its models' }).click();
    await expect.element(page.getByRole('button', { name: /^Model: llama3\.3:70b/ })).toBeVisible();
  });

  it("gives a recommended model its line, as the presets say why it's recommended", async () => {
    await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-test');
    await page.getByRole('button', { name: /^Model: / }).click();
    await expect.element(page.getByText('the model these readings were tuned on')).toBeVisible();
  });

  it('lists no models of a key typed for another provider, when the visitor switches at once', async () => {
    const { lists } = await section({ listed: { ok: true, models: [{ id: 'llama3.3:70b', name: 'llama3.3:70b' }] } });
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-test');
    await choose('Ollama');
    await expect.element(page.getByRole('button', { name: /^Model: llama3\.3:70b/ })).toBeVisible();
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(lists).toEqual([{ preset: 'ollama', key: '' }]);
  });

  it('brings back the model last chosen when the visitor comes back to its provider', async () => {
    const storage = memoryStorage();
    new KeyRing(storage).remember('anthropic', 'sk-ant-api03-test');
    await section({ storage, choice: { preset: 'anthropic', model: 'claude-sonnet-5-5' } });
    await expect.element(page.getByRole('button', { name: /^Model: Claude Sonnet 5\.5/ })).toBeVisible();
    await choose('OpenAI');
    await choose('Anthropic');
    await expect.element(page.getByRole('button', { name: /^Model: Claude Sonnet 5\.5/ })).toBeVisible();
  });

  it('moves between choices by keyboard', async () => {
    await section();
    await choose('Anthropic');
    await keyField().fill('sk-ant-api03-test');
    await page.getByRole('button', { name: /^Model: / }).click();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('group', { name: 'Models this key can use' })).not.toBeInTheDocument();
  });
});
