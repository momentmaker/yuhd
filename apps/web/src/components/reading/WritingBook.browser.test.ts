import '../../styles/global.css';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { bookOf } from '../../lib/reading/book';
import { parseReading } from '../../lib/reading/markdown';
import { shownText } from '../../lib/reading/own-key/writing';
import WritingBook from './WritingBook.svelte';

const pagesOf = (text: string) => bookOf(parseReading(text, new Set(['hd:type:manifestor']))).pages;
const foot = createRawSnippet(() => ({ render: () => '<p>The foot.</p>' }));

async function writing(text: string, still = true, live = true) {
  return await render(WritingBook, {
    title: 'The Deer Who Builds a House',
    sub: 'Being written by Claude Opus 5.5, with your Anthropic key.',
    pages: pagesOf(text),
    writing: live,
    foot,
    facts: new Map(),
    place: () => 'link' as const,
    href: (id: string) => id,
    still,
  });
}

const points = () => document.querySelectorAll('.prose .point');

describe('a reading as it is written', () => {
  it('shows its title, the writing line, its newest page and the foot', async () => {
    await writing('# The Deer\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧.');
    await expect.element(page.getByRole('heading', { level: 1, name: 'The Deer Who Builds a House' })).toBeVisible();
    await expect.element(page.getByText('Being written by Claude Opus 5.5, with your Anthropic key.')).toBeVisible();
    await expect.element(page.getByRole('heading', { level: 2, name: 'The core' })).toBeVisible();
    await expect.element(page.getByText('The foot.')).toBeVisible();
  });

  it('ends its words so far with a writing point, at the end of the last paragraph only', async () => {
    await writing('# T\n\n## The core\n\nFirst paragraph.\n\nSecond, still go');
    expect([points().length, points()[0]?.parentElement?.textContent]).toEqual([1, 'Second, still go']);
  });

  it('breathes both points on a swell, easing in and out, never a dip that holds (the motion review)', async () => {
    await writing('# T\n\n## The core\n\nSecond, still go', false);
    const sub = getComputedStyle(document.querySelector('.sub') as Element, '::before');
    const point = getComputedStyle(points()[0] as Element);
    expect([sub.animationTimingFunction, point.animationTimingFunction]).toEqual(['ease-in-out', 'ease-in-out']);
  });

  it('holds the writing point still under ?still, as reduced motion does (the motion review)', async () => {
    await writing('# T\n\n## The core\n\nSecond, still go', true);
    expect(getComputedStyle(points()[0] as Element).animationName).toBe('none');
  });

  it('draws a bold run still being written as bold, never as its raw marks (the motion review)', async () => {
    // The page draws the book from shownText's words, as here.
    await writing(shownText('# T\n\n## The core\n\n**The first agre'));
    const prose = document.querySelector('.prose');
    expect([prose?.querySelector('strong')?.textContent, prose?.textContent?.includes('**')]).toEqual([
      'The first agre',
      false,
    ]);
  });

  it('lights a mark as its tag completes, never one already on the page when it appeared (the motion review)', async () => {
    // #given a page being written with one mark on it
    const book = await writing('# T\n\n## The core\n\nYou begin ⟦hd:type:manifestor⟧. Ag', false);
    // #when the next tag completes
    await book.rerender({
      pages: pagesOf('# T\n\n## The core\n\nYou begin ⟦hd:type:manifestor⟧. Again ⟦hd:type:manifestor⟧.'),
    });
    // #then only the new mark lights as it arrives
    await expect
      .poll(() => [...document.querySelectorAll('.prose .pt')].map((point) => point.classList.contains('arriving')))
      .toEqual([false, true]);
  });

  it("draws an arriving mark with the comp's light, a glow settling into its own fill", async () => {
    const book = await writing('# T\n\n## The core\n\nYou begin. Ag', false);
    await book.rerender({ pages: pagesOf('# T\n\n## The core\n\nYou begin. Again ⟦hd:type:manifestor⟧.') });
    await expect.poll(() => document.querySelector('.prose .pt.arriving .shape')).not.toBeNull();
    expect(getComputedStyle(document.querySelector('.prose .pt.arriving .shape') as Element).animationName).toMatch(
      /light$/,
    );
  });

  it('lights nothing again when the visitor turns away from the page being written and back to it', async () => {
    // #given the page being written, its mark already lit
    const book = await writing('# T\n\n## The core\n\nFirst.\n\n## Your gifts\n\nYou beg', false);
    await book.rerender({
      pages: pagesOf('# T\n\n## The core\n\nFirst.\n\n## Your gifts\n\nYou begin ⟦hd:type:manifestor⟧. On'),
    });
    await expect.poll(() => document.querySelectorAll('.prose .pt.arriving').length).toBe(1);
    // #when the visitor turns back a page, then on to the writing again
    await book.rerender({ page: 0 });
    await expect.element(page.getByRole('heading', { level: 2, name: 'The core' })).toBeVisible();
    await book.rerender({ page: 1 });
    await expect.element(page.getByRole('heading', { level: 2, name: 'Your gifts' })).toBeVisible();
    // #then its mark is there, as it was, not lit again
    expect(document.querySelectorAll('.prose .pt.arriving')).toHaveLength(0);
  });

  it('lights no mark as it arrives under still', async () => {
    const book = await writing('# T\n\n## The core\n\nYou begin. Ag', true);
    await book.rerender({ pages: pagesOf('# T\n\n## The core\n\nYou begin. Again ⟦hd:type:manifestor⟧.') });
    await expect.element(page.getByRole('button', { name: /./ }).first()).toBeVisible();
    expect(document.querySelectorAll('.prose .pt.arriving')).toHaveLength(0);
  });

  it('shows no writing point once the writing has ended', async () => {
    await writing('# T\n\n## The core\n\nAll of it.', true, false);
    expect(points().length).toBe(0);
  });

  it('turns to a page as it starts, the visitor following the writing', async () => {
    // #given a reading on its first page
    const book = await writing('# T\n\n## The core\n\nFirst.');
    // #when the next section begins
    await book.rerender({ pages: pagesOf('# T\n\n## The core\n\nFirst.\n\n## Your gifts\n\nSecond') });
    // #then the newest page is shown
    await expect.element(page.getByRole('heading', { level: 2, name: 'Your gifts' })).toBeVisible();
  });

  it('stays on a page the visitor turned back to, while the writing goes on', async () => {
    // #given a reading on its second page, turned back to the first
    const book = await writing('# T\n\n## The core\n\nFirst.\n\n## Your gifts\n\nSecond');
    await book.rerender({ page: 0 });
    // #when a third page begins
    await book.rerender({
      pages: pagesOf('# T\n\n## The core\n\nFirst.\n\n## Your gifts\n\nSecond.\n\n## The year ahead\n\nThird'),
    });
    // #then the visitor is still reading the first
    await expect.element(page.getByRole('heading', { level: 2, name: 'The core' })).toBeVisible();
  });
});
