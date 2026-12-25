import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { presetById } from '../../lib/reading/own-key/presets';
import type { ThreadTurn } from '../../lib/reading/record';
import FollowUps from './FollowUps.svelte';

const anthropic = presetById('anthropic');
if (!anthropic) throw new Error('the presets lost Anthropic');
const WITH = { preset: anthropic, model: { id: 'claude-opus-5-5', name: 'claude-opus-5-5' }, key: 'sk-ant' };
const THREAD: ThreadTurn[] = [
  { role: 'visitor', text: 'What about Saturn?', at: '2026-12-23T10:00:00.000Z' },
  { role: 'reader', text: 'You begin things ⟦hd:type:manifestor⟧.', at: '2026-12-23T10:00:20.000Z' },
];

const FREE = { free: true as const, provider: 'anthropic' as const, name: 'Claude Opus 5.5', left: 2 };

type Over = Partial<{
  thread: ThreadTurn[];
  asking: typeof WITH | typeof FREE | null;
  answer: unknown;
  waiting: string | null;
  still: boolean;
  closed: string | null;
  onplace: () => void;
}>;
async function questions(over: Over = {}) {
  const onask = vi.fn();
  const onstop = vi.fn();
  const view = await render(FollowUps, {
    thread: over.thread ?? THREAD,
    ids: new Set(['hd:type:manifestor']),
    facts: new Map(),
    place: () => 'link' as const,
    href: (id: string) => id,
    asking: over.asking === undefined ? WITH : over.asking,
    answer: (over.answer ?? null) as never,
    waiting: over.waiting ?? null,
    still: over.still ?? false,
    onask,
    onstop,
    timeZone: 'UTC',
    closed: over.closed ?? null,
    onplace: over.onplace,
  });
  return { view, onask, onstop };
}

const WAITS = 'Ask waits while this device rebuilds the chart this reading was written for.';

const box = () => page.getByRole('textbox', { name: 'Ask about this reading' });
const ask = () => page.getByRole('button', { name: 'Ask', exact: true });

describe('Your questions', () => {
  it('points a question about a place to a new reading that can read the map', async () => {
    const onplace = vi.fn();
    await questions({ onplace });
    const start = page.getByRole('button', { name: 'Start one' });
    await box().fill('Why am I so tired?');
    await expect.element(start).not.toBeInTheDocument();
    await box().fill('Should I move to Lisbon?');
    await expect.element(start).toBeVisible();
    // Pressed by key: a pointer left here would rest on the edge of the next test's Ask, which lifts under it.
    (start.element() as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    expect(onplace).toHaveBeenCalledOnce();
  });

  it('says what the page is for, under its heading (comps decision 11)', async () => {
    await questions({ thread: [] });
    await expect
      .element(
        page.getByText(
          'Ask what the reading left open. Each answer is checked against the chart this reading was written for.',
        ),
      )
      .toBeVisible();
  });

  it('shows each question under the day it was asked, and its answer with its marks', async () => {
    await questions();
    await expect.element(page.getByText('You asked, December 23')).toBeVisible();
    await expect.element(page.getByText('What about Saturn?')).toBeVisible();
    expect(document.querySelectorAll('.prose .pt')).toHaveLength(1);
  });

  it('keeps the lines of a question asked over more than one', async () => {
    await questions({ thread: [{ role: 'visitor', text: 'And now?\nOr later?', at: '2026-12-23T10:00:00.000Z' }] });
    const question = page.getByText(/^And now\?/).element();
    expect(getComputedStyle(question).whiteSpace).toBe('pre-line');
  });

  it('asks the question as typed, without the spaces around it', async () => {
    const { onask } = await questions();
    await box().fill('  And should I begin now?  ');
    await ask().click();
    expect(onask).toHaveBeenCalledWith('And should I begin now?');
  });

  it("keeps Ask lit at rest, the page's Ember, before a question is typed (comps decision 11)", async () => {
    await questions();
    await expect.element(ask()).toBeEnabled();
  });

  it('asks nothing for an empty box: it puts the visitor in the box and says a question comes first', async () => {
    // #given the box empty
    const { onask } = await questions();
    // #when the visitor presses Ask
    await ask().click();
    // #then nothing is asked, the box holds the focus, and the page says why
    await expect.element(page.getByText('Write your question first.')).toBeVisible();
    expect([onask.mock.calls.length, document.activeElement === box().element()]).toEqual([0, true]);
  });

  it('says what it asks with, the prompt, the reading and the questions so far (comps decision 11)', async () => {
    await questions();
    await expect
      .element(
        page.getByText(
          'Asked with your Anthropic key, claude-opus-5-5, with the prompt, the reading and these questions so far.',
        ),
      )
      .toBeVisible();
  });

  it("writes an answer as it arrives, ending at the writing point, with Stop in Ask's place", async () => {
    const { onstop } = await questions({
      answer: { question: 'And now?', at: '2026-12-23T10:05:00.000Z', text: 'Begin, ', live: true, problem: null },
    });
    await expect.element(page.getByText('And now?')).toBeVisible();
    expect(document.querySelectorAll('.prose .point')).toHaveLength(1);
    await page.getByRole('button', { name: 'Stop' }).click();
    expect([onstop.mock.calls.length, ask().elements().length]).toEqual([1, 0]);
  });

  it('dims the question in the box while its answer is written, keeping it to ask again (the motion review)', async () => {
    // #given a question typed, its answer now being written
    const { view } = await questions({ thread: [] });
    await box().fill('And now?');
    const answer = { question: 'And now?', at: '2026-12-23T10:05:00.000Z', text: 'Begin', live: true, problem: null };
    await view.rerender({ answer });
    // #then the box keeps it, quiet, not to be edited while it is answered
    const ink3 = document.createElement('i');
    ink3.style.color = 'var(--ink-3)';
    document.body.append(ink3);
    const field = box().element() as HTMLTextAreaElement;
    expect([field.value, field.readOnly, getComputedStyle(field).color]).toEqual([
      'And now?',
      true,
      getComputedStyle(ink3).color,
    ]);
  });

  it('moves the focus to Stop as an answer starts, and back to the box, saying so, once it is kept (the final review)', async () => {
    // #given the visitor pressing Ask
    const { view } = await questions({ thread: [] });
    await box().fill('And now?');
    (ask().element() as HTMLButtonElement).focus();
    // #when the answer starts
    const answer = { question: 'And now?', at: '2026-12-23T10:05:00.000Z', text: 'Begin.', live: true, problem: null };
    await view.rerender({ answer });
    await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Stop');
    // #when it is kept
    await view.rerender({
      thread: [
        { role: 'visitor', text: 'And now?', at: '2026-12-23T10:05:00.000Z' },
        { role: 'reader', text: 'Begin.', at: '2026-12-23T10:05:20.000Z' },
      ],
      answer: null,
    });
    // #then the box has the focus again, and a live line says the answer is kept
    await expect.poll(() => document.activeElement === box().element()).toBe(true);
    await expect
      .element(page.getByRole('status').filter({ hasText: 'Answered, and kept with the reading.' }))
      .toBeInTheDocument();
  });

  it('keeps the box where it stands when an answer is kept (the motion review)', async () => {
    // #given an answer being written
    const answer = { question: 'And now?', at: '2026-12-23T10:05:00.000Z', text: 'Begin.', live: true, problem: null };
    const { view } = await questions({ thread: [], answer });
    const before = box().element().getBoundingClientRect().top;
    // #when it is kept in the thread
    await view.rerender({
      thread: [
        { role: 'visitor', text: 'And now?', at: '2026-12-23T10:05:00.000Z' },
        { role: 'reader', text: 'Begin.', at: '2026-12-23T10:05:20.000Z' },
      ],
      answer: null,
    });
    await expect.element(ask()).toBeVisible();
    // #then the box hasn't moved
    expect(Math.abs(box().element().getBoundingClientRect().top - before)).toBeLessThanOrEqual(1);
  });

  it("holds an answer's writing point still under ?still (the motion review)", async () => {
    await questions({
      answer: { question: 'And now?', at: '2026-12-23T10:05:00.000Z', text: 'Begin', live: true, problem: null },
      still: true,
    });
    expect(getComputedStyle(document.querySelector('.prose .point') as Element).animationName).toBe('none');
  });

  it('shows the question being answered under its day, as it will be kept, so nothing moves when it is (the motion review)', async () => {
    const answer = { question: 'And now?', at: '2026-12-23T10:05:00.000Z', text: 'Begin', live: true, problem: null };
    await questions({ thread: [], answer });
    await expect.element(page.getByText('You asked, December 23')).toBeVisible();
  });

  it('says what went wrong under Ask, keeping the question in the box to ask again', async () => {
    const { view } = await questions();
    await box().fill('And now?');
    await view.rerender({
      answer: {
        question: 'And now?',
        at: '2026-12-23T10:05:00.000Z',
        text: '',
        live: false,
        problem: { kind: 'limit', said: null },
      },
    });
    await expect.element(page.getByText(/^Anthropic says this key is out of credit/)).toBeVisible();
    await expect.element(box()).toHaveValue('And now?');
  });

  it('clears the box once the answer is kept in the thread', async () => {
    const { view } = await questions();
    await box().fill('And now?');
    await view.rerender({
      thread: [
        ...THREAD,
        { role: 'visitor', text: 'And now?', at: '2026-12-23T10:01:00.000Z' },
        { role: 'reader', text: 'Begin.', at: '2026-12-23T10:01:09.000Z' },
      ],
    });
    await expect.element(box()).toHaveValue('');
  });

  it("says why it can't be asked rather than sending a visitor with no key off for one (the final review)", async () => {
    await questions({ asking: null, waiting: WAITS });
    await expect.element(page.getByText(WAITS)).toBeVisible();
    expect(page.getByText(/^To ask, paste your own key/).elements()).toHaveLength(0);
  });

  it('says how to ask when no key is held, with no Ask to press', async () => {
    await questions({ asking: null });
    await expect
      .element(page.getByText(/^To ask, paste your own key for a provider under A new reading/))
      .toBeVisible();
    expect(ask().elements()).toHaveLength(0);
  });

  it('waits while the chart this reading was written for is still being rebuilt', async () => {
    await questions({ waiting: WAITS });
    await box().fill('And now?');
    await expect.element(ask()).toBeDisabled();
  });

  it('says why Ask waits, under it', async () => {
    await questions({ waiting: WAITS });
    await expect.element(page.getByText(WAITS)).toBeVisible();
  });

  it('says a free reading’s question is asked of its model, free, and how many are left (free-reading spec §2 step 5)', async () => {
    await questions({ asking: FREE });
    await expect
      .element(
        page.getByText(
          'Asked of Claude Opus 5.5, free, with the prompt, the reading and these questions so far. 2 questions left.',
        ),
      )
      .toBeVisible();
  });

  it('asks nothing more once a free reading’s questions are used, saying so', async () => {
    await questions({ asking: { ...FREE, left: 0 } });
    await expect.element(page.getByText('That was this free reading’s last question.')).toBeVisible();
    await expect.element(ask()).toBeDisabled();
  });

  it('says what went wrong with a free question in the words the page gave', async () => {
    const answer = {
      question: 'And then?',
      at: '2026-12-23T11:00:00.000Z',
      text: '',
      live: false,
      problem: { kind: 'other', said: null },
      words: 'Questions about a free reading close 7 days after it was written.',
    };
    await questions({ asking: FREE, answer });
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('Questions about a free reading close 7 days after it was written.');
  });

  it('says why a free reading’s questions are closed, in place of how to get a key', async () => {
    const closed =
      'Questions about this free reading closed 7 days after it was written, or were asked on another device. To ask more, paste your own key under A new reading.';
    await questions({ asking: null, closed });
    await expect.element(page.getByText(closed)).toBeVisible();
  });
});
