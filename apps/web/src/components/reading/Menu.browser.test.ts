import '../../styles/global.css';
import { createRawSnippet, type Snippet } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { ReadingRequest, RequestPlaces } from '../../lib/reading/menu';
import { promptFacts } from '../../lib/reading/notes';
import Menu from './Menu.svelte';

type Over = Partial<{
  child: boolean;
  rough: boolean;
  returning: boolean;
  ready: boolean;
  quiet: boolean;
  copied: boolean;
  downloaded: boolean;
  ondownload: (request: ReadingRequest) => Promise<boolean>;
  belong: Snippet;
  places: RequestPlaces;
}>;

async function open(over: Over = {}) {
  const oncopy = vi.fn(async (_request: ReadingRequest) => ({ copied: over.copied ?? true, prompt: '# The prompt' }));
  const ondownload = vi.fn(over.ondownload ?? (async (_request: ReadingRequest) => over.downloaded ?? true));
  const rendered = await render(Menu, {
    child: over.child ?? false,
    age: over.child ? 9 : 35,
    rough: over.rough ?? false,
    returning: over.returning ?? false,
    ready: over.ready ?? true,
    quiet: over.quiet ?? false,
    oncopy,
    ondownload,
    ...(over.belong ? { belong: over.belong } : {}),
    ...(over.places ? { places: over.places } : {}),
  });
  return { ...rendered, oncopy, ondownload };
}

const tick = (name: string) => page.getByRole('button', { name: new RegExp(`^${name}`) });

const PLACES = {
  home: { name: 'Chicago', label: 'Chicago, Illinois, United States', lat: 41.85, lon: -87.65 },
  wonder: [],
};
const offer = () => page.getByRole('button', { name: 'Add the map of your birth sky' });
const question = () => page.getByRole('textbox', { name: 'One question of your own' });

describe('where you belong, on the menu', () => {
  const belong = createRawSnippet(() => ({ render: () => '<p>The globe.</p>' }));

  it('opens its sentence and globe once chosen, and sends its places with the request', async () => {
    const { oncopy } = await open({ belong, places: PLACES });
    await expect.element(page.getByText('The globe.')).not.toBeInTheDocument();
    await tick('Where you belong').click();
    await expect.element(page.getByText('The globe.')).toBeVisible();
    await page.getByRole('button', { name: 'Copy prompt' }).click();
    expect(oncopy.mock.lastCall?.[0]).toMatchObject({ ticks: ['belong'], places: PLACES });
  });

  it('sends no place with a reading that does not ask about one', async () => {
    const { oncopy } = await open({ belong, places: PLACES });
    await tick('Your gifts').click();
    await page.getByRole('button', { name: 'Copy prompt' }).click();
    expect(oncopy.mock.lastCall?.[0]).not.toHaveProperty('places');
  });

  it('offers the map for a typed question about a place, and adds it only when pressed', async () => {
    await open({ belong, places: PLACES });
    await question().fill('What should I learn next?');
    await expect.element(offer()).not.toBeInTheDocument();
    await question().fill('Should I move to Lisbon?');
    await expect.element(tick('Where you belong')).toHaveAttribute('aria-pressed', 'false');
    // #when the offer is taken
    await offer().click();
    // #then the question is chosen, its sentence has the focus, and the offer is gone
    await expect.element(tick('Where you belong')).toHaveAttribute('aria-pressed', 'true');
    await expect.element(page.getByRole('region', { name: 'Where you belong' })).toHaveFocus();
    await expect.element(offer()).not.toBeInTheDocument();
  });

  it('says to unchoose one when three are chosen already', async () => {
    await open({ belong, places: PLACES });
    for (const name of ['Your gifts', 'This chapter', 'Purpose']) await tick(name).click();
    await question().fill('Which city suits me?');
    await expect.element(page.getByText(/Unchoose one above to add the map/)).toBeVisible();
    await expect.element(offer()).not.toBeInTheDocument();
  });

  it('is never offered for a child', async () => {
    await open({ child: true, belong, places: PLACES });
    await question().fill('Should we move to Lisbon?');
    await expect.element(page.getByText(/question about a place/)).not.toBeInTheDocument();
    await expect.element(tick('Where you belong')).not.toBeInTheDocument();
  });
});

describe('the menu', () => {
  it('opens with the core line and the fourteen questions, none chosen', async () => {
    const { container } = await open();
    await expect.element(page.getByText(/^Every reading begins with who you are/)).toBeVisible();
    expect(container.querySelectorAll('.tick')).toHaveLength(14);
    expect(container.querySelectorAll('.tick[aria-pressed="true"]')).toHaveLength(0);
  });

  it('takes up to three, then holds the rest until one is unchosen', async () => {
    // #given the menu
    const { container } = await open();
    // #when three are chosen and a fourth is tried
    await tick('Your gifts').click();
    await tick('This chapter').click();
    await tick('The year ahead').click();
    // A held choice is marked aria-disabled, which Playwright won't click; a tap still lands on it.
    await tick('Purpose').click({ force: true });
    // #then the fourth is not chosen, the rest are held, and the limit says why
    expect(container.querySelectorAll('.tick[aria-pressed="true"]')).toHaveLength(3);
    await expect.element(tick('Purpose')).toHaveAttribute('aria-disabled', 'true');
    await expect.element(page.getByText("That's three. Unchoose one to pick another.")).toBeVisible();
    // #when one is unchosen, the fourth can be chosen
    await tick('This chapter').click();
    await tick('Purpose').click();
    await expect.element(tick('Purpose')).toHaveAttribute('aria-pressed', 'true');
  });

  it("speaks to a parent about a child, with the child's questions", async () => {
    await open({ child: true });
    await expect.element(page.getByText(/^Written for a parent: understanding your child, who is 9\./)).toBeVisible();
    await expect.element(tick('How they learn')).toBeVisible();
    expect(tick('How you love').elements()).toHaveLength(0);
  });

  it('says a rough birth time leaves out what depends on it', async () => {
    await open({ rough: true });
    await expect.element(page.getByText(/^Your birth time is known only roughly/)).toBeVisible();
  });

  it('tells a returning reader the core will be short, once they choose something', async () => {
    await open({ returning: true });
    const note = page.getByText(/^This chart has been read here before/);
    expect(note.elements()).toHaveLength(0);
    await tick('Your gifts').click();
    await expect.element(note).toBeVisible();
  });

  it('copies the prompt for what was chosen, and says what to do next', async () => {
    // #given two questions, a question of the visitor's own and the straight voice
    const { oncopy } = await open();
    await tick('Your gifts').click();
    await tick('How you decide').click();
    await page.getByRole('textbox', { name: 'One question of your own' }).fill('  Why do I keep starting over?  ');
    await page.getByText('Straight talk', { exact: true }).click();
    // #when the prompt is copied
    await page.getByRole('button', { name: 'Copy prompt' }).click();
    // #then the request goes as chosen, and the page says to paste it into a chat
    expect(oncopy).toHaveBeenCalledWith({
      ticks: ['gifts', 'decide'],
      voice: 'straight',
      question: 'Why do I keep starting over?',
      child: false,
    });
    await expect.element(page.getByRole('status')).toMatchTextContent('Copied. Paste it into a chat');
  });

  it("offers the prompt to copy by hand when the browser won't copy it", async () => {
    await open({ copied: false });
    await page.getByRole('button', { name: 'Copy prompt' }).click();
    await expect
      .element(page.getByRole('textbox', { name: 'The prompt, to copy by hand' }))
      .toHaveValue('# The prompt');
  });

  it('downloads the prompt and the charts for what was chosen, and says what to do with them', async () => {
    // #given a question chosen
    const { ondownload } = await open();
    await tick('Your gifts').click();
    // #when the prompt is downloaded
    await page.getByRole('button', { name: 'Download' }).click();
    // #then the request goes as chosen, and the page says to paste prompt.md into a chat
    expect(ondownload).toHaveBeenCalledWith({ ticks: ['gifts'], voice: 'gentle', question: '', child: false });
    await expect.element(page.getByRole('status')).toMatchTextContent('Saved. Paste prompt.md into a chat');
  });

  it('holds Download while the charts are drawn, and says so', async () => {
    // #given a download whose charts are still being drawn
    let finish: (saved: boolean) => void = () => {};
    await open({ ondownload: () => new Promise<boolean>((resolve) => (finish = resolve)) });
    // #when it is asked for
    await page.getByRole('button', { name: 'Download' }).click();
    // #then Download waits, and the page says why
    await expect.element(page.getByRole('button', { name: 'Download' })).toBeDisabled();
    await expect.element(page.getByRole('status')).toMatchTextContent('Drawing your charts for the download');
    finish(true);
  });

  it("says so when this browser couldn't draw the charts for the download", async () => {
    await open({ downloaded: false });
    await page.getByRole('button', { name: 'Download' }).click();
    await expect
      .element(page.getByRole('status'))
      .toMatchTextContent("This browser couldn't draw the charts for the download. Copy prompt still works.");
  });

  it('gives Download back, and says so, when drawing the charts fails outright', async () => {
    // #given a download whose drawing throws
    await open({ ondownload: async () => Promise.reject(new Error('the canvas went away')) });
    // #when it is asked for
    await page.getByRole('button', { name: 'Download' }).click();
    // #then the page says the charts couldn't be drawn, and Download can be asked for again
    await expect
      .element(page.getByRole('status'))
      .toMatchTextContent("This browser couldn't draw the charts for the download. Copy prompt still works.");
    await expect.element(page.getByRole('button', { name: 'Download' })).toBeEnabled();
  });

  it('waits for the charts before it can download', async () => {
    await open({ ready: false });
    await expect.element(page.getByRole('button', { name: 'Download' })).toBeDisabled();
  });

  it('waits for the charts before it can copy', async () => {
    await open({ ready: false });
    await expect.element(page.getByRole('button', { name: 'Copy prompt' })).toBeDisabled();
    await expect.element(page.getByRole('status')).toMatchTextContent('Working out your charts first…');
  });

  it('makes Copy prompt the Ember, and quiet once a pasted reading waits to be kept', async () => {
    const { container, rerender } = await open();
    expect(container.querySelector('button.go')?.textContent).toMatch(/Copy prompt/);
    await rerender({ quiet: true });
    expect(container.querySelector('button.go')).toBeNull();
  });

  it('opens each chat app in a new tab', async () => {
    await open();
    const claude = page.getByRole('link', { name: /^Claude/ });
    await expect.element(claude).toHaveAttribute('href', 'https://claude.ai/new');
    await expect.element(claude).toHaveAttribute('target', '_blank');
    await expect.element(claude).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('chooses a voice with the arrow keys, as radio buttons do', async () => {
    const { oncopy } = await open();
    // The radio is hidden behind its label's words, so focus goes to it as a Tab would take it there.
    (page.getByRole('radio', { name: 'Gentle' }).element() as HTMLInputElement).focus();
    await userEvent.keyboard('{ArrowRight}');
    await page.getByRole('button', { name: 'Copy prompt' }).click();
    expect(oncopy.mock.calls[0]?.[0].voice).toBe('straight');
  });

  it('lists what the chosen questions will read, each line led by its tradition’s mark, and nothing until one is chosen', async () => {
    // #given today's chart, as the prompt words two of its lines
    const facts = promptFacts(
      '## The charts\n\n### Human Design\n\n- Channel 1–8 ⟦hd:channel:1-8⟧\n\n### Jyotish\n\n- Moon: Taurus 27° ⟦jy:moon:dignity:exalted⟧',
    );
    await render(Menu, {
      child: false,
      age: 35,
      rough: false,
      returning: false,
      ready: true,
      quiet: false,
      oncopy: vi.fn(),
      ondownload: vi.fn(),
      facts,
    });
    const reads = () => page.getByRole('list', { name: 'What it will read' });
    expect(reads().elements()).toHaveLength(0);
    // #when the gifts are chosen
    await tick('Your gifts').click();
    // #then both lines are listed, each led by its mark
    const items = [...reads().element().querySelectorAll('li')];
    expect(
      items.map((li) => [li.querySelector('[data-tradition]')?.getAttribute('data-tradition'), li.textContent?.trim()]),
    ).toEqual([
      ['hd', 'Channel 1–8'],
      ['jy', 'Moon: Taurus 27°'],
    ]);
  });

  it('keeps a listed line in one run of words beside its mark, Han characters and all, on a phone', async () => {
    // #given a phone's width, and this chapter's luck pillar, which the prompt names in Han characters
    const target = document.body.appendChild(document.createElement('div'));
    target.style.width = '335px';
    const facts = promptFacts(
      '## The charts\n\n### Now, as of December 18, 2026\n\n- Luck pillar: 乙酉 yǐ yǒu, September 22, 2018 to September 22, 2028 ⟦bz:luck:yi-you⟧',
    );
    await render(Menu, {
      target,
      props: {
        child: false,
        age: 35,
        rough: false,
        returning: false,
        ready: true,
        quiet: false,
        oncopy: vi.fn(),
        ondownload: vi.fn(),
        facts,
      },
    });
    // #when this chapter is chosen
    await tick('This chapter').click();
    // #then the two characters sit on one line, in the run of the words, not stacked in a column of their own
    const han = page.getByRole('list', { name: 'What it will read' }).element().querySelector('[lang="zh-Hans"]');
    const size = han ? Number.parseFloat(getComputedStyle(han).fontSize) : 0;
    expect(han?.getBoundingClientRect().height ?? 0).toBeLessThan(size * 2);
    target.remove();
  });

  describe('with a second path', () => {
    /** A stand-in for the own-key section: its button reads the menu's request when pressed, as Write my reading does. */
    const path = createRawSnippet((request: () => () => ReadingRequest) => ({
      render: () => '<section aria-label="Your own key"><button type="button">Write my reading</button></section>',
      setup: (node: Element) => {
        const button = node.querySelector('button');
        button?.addEventListener('click', () => {
          button.textContent = `Asked in a ${request()().voice} voice`;
        });
      },
    }));

    async function withPath(pathLeads: boolean) {
      return await render(Menu, {
        child: false,
        age: 35,
        rough: false,
        returning: false,
        ready: true,
        quiet: false,
        oncopy: vi.fn(),
        ondownload: vi.fn(),
        path,
        pathLeads,
      });
    }
    const comesBefore = (a: Element | null, b: Element | null): boolean =>
      Boolean(a && b && a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

    it('sets it under the chat path, as the second section (own-key comps decision 1)', async () => {
      await withPath(false);
      const take = document.querySelector('.take');
      const own = document.querySelector('[aria-label="Your own key"]');
      expect(comesBefore(take, own)).toBe(true);
    });

    it('sets it first when it leads, a key being held (comps decision 5)', async () => {
      await withPath(true);
      const take = document.querySelector('.take');
      const own = document.querySelector('[aria-label="Your own key"]');
      expect(comesBefore(own, take)).toBe(true);
    });

    it("hands it the menu's request as it is when it asks, the voice chosen since included", async () => {
      await withPath(false);
      await page.getByText(/straight talk/i).click();
      await page.getByRole('button', { name: 'Write my reading' }).click();
      await expect.element(page.getByRole('button', { name: 'Asked in a straight voice' })).toBeVisible();
    });
  });
});
