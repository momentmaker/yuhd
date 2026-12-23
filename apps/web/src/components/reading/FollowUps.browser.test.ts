import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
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

type Over = Partial<{
  thread: ThreadTurn[];
  asking: typeof WITH | null;
  answer: unknown;
  waiting: string | null;
  still: boolean;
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
  });
  return { view, onask, onstop };
}

const WAITS = 'Ask waits while this device rebuilds the chart this reading was written for.';

const box = () => page.getByRole('textbox', { name: 'Ask about this reading' });
const ask = () => page.getByRole('button', { name: 'Ask', exact: true });

describe('Your questions', () => {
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

  it('writes an answer as it arrives, ending at the writing point, with Stop, and Ask waiting', async () => {
    const { onstop } = await questions({
      answer: { question: 'And now?', at: '2026-12-23T10:05:00.000Z', text: 'Begin, ', live: true, problem: null },
    });
    await expect.element(page.getByText('And now?')).toBeVisible();
    expect(document.querySelectorAll('.prose .point')).toHaveLength(1);
    await page.getByRole('button', { name: 'Stop' }).click();
    expect(onstop).toHaveBeenCalledOnce();
    await expect.element(ask()).toBeDisabled();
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

  it('says how to ask when no key is held, with no Ask to press', async () => {
    await questions({ asking: null });
    await expect.element(page.getByText(/To ask, write with your own key/)).toBeVisible();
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
});
