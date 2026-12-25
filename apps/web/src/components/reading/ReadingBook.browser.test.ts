import '../../styles/global.css';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { bookOf } from '../../lib/reading/book';
import { parseReading } from '../../lib/reading/markdown';
import ReadingBand from './ReadingBand.svelte';
import ReadingBook from './ReadingBook.svelte';

const BOOK = bookOf(
  parseReading('# The one who starts\n\n## The core\n\nFirst words.\n\n## Your gifts\n\nSecond words.', new Set()),
);
const last = createRawSnippet(() => ({ render: () => '<p>The back matter.</p>' }));

async function open(notice: string | null = null, still = true) {
  return await render(ReadingBook, {
    title: 'The one who starts',
    sub: "A gentle reading of Tokyo test's birth moment, kept December 18, 2026.",
    notice,
    pages: BOOK.pages,
    last,
    facts: new Map(),
    place: () => 'link' as const,
    href: (id: string) => id,
    still,
  });
}

const next = () => page.getByRole('button', { name: /^On to / });
const back = () => page.getByRole('button', { name: /^Back to / });

describe('a kept reading, as a book', () => {
  it('opens on its first page: the title, the line under it, the section and its words', async () => {
    await open();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The one who starts' })).toBeVisible();
    await expect.element(page.getByRole('heading', { level: 2, name: 'The core' })).toBeVisible();
    await expect.element(page.getByText('First words.')).toBeVisible();
    await expect.element(page.getByText('1 of 3')).toBeVisible();
    expect(back().elements()).toHaveLength(0);
  });

  it("brings a turned page's top into view under the sky band, never behind it", async () => {
    // #given a book under the sky band, scrolled so its top sits under the band's 64px
    const before = document.createElement('div');
    const after = document.createElement('div');
    before.style.height = '3000px';
    after.style.height = '3000px';
    document.body.append(before);
    try {
      await render(ReadingBand, { band: null, still: true });
      const { container } = await open();
      document.body.append(after);
      const leaf = container.querySelector('.leaf') as HTMLElement;
      scrollTo({ top: leaf.getBoundingClientRect().top + scrollY - 30, behavior: 'instant' });
      expect(Math.round(leaf.getBoundingClientRect().top)).toBe(30);
      // #when the next page is turned to
      await next().click();
      // #then its top shows below the band
      await expect.poll(() => leaf.getBoundingClientRect().top).toBeGreaterThanOrEqual(64);
    } finally {
      before.remove();
      after.remove();
    }
  });

  it("goes straight to the turned page's top, rather than gliding the whole page past", async () => {
    // #given a moving book whose reader is far down a long page
    const before = document.createElement('div');
    const after = document.createElement('div');
    before.style.height = '3000px';
    after.style.height = '3000px';
    document.body.append(before);
    try {
      await render(ReadingBand, { band: null, still: true });
      const { container } = await open(null, false);
      document.body.append(after);
      const leaf = container.querySelector('.leaf') as HTMLElement;
      scrollTo({ top: leaf.getBoundingClientRect().top + scrollY + 600, behavior: 'instant' });
      // #when the next page is turned to from the keyboard, which scrolls nothing itself, as a click on a control can
      await userEvent.keyboard('{ArrowRight}');
      await expect.element(page.getByText('Second words.')).toBeInTheDocument();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      // #then its top is already where the band's scroll padding puts it, two frames on
      const padding = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
      expect([padding >= 64, Math.round(leaf.getBoundingClientRect().top)]).toEqual([true, padding]);
    } finally {
      before.remove();
      after.remove();
    }
  });

  it('brings the turned page in at once, its words at full strength as it appears', async () => {
    // #given a moving book
    const { container } = await open(null, false);
    // #when the next page is turned to
    await next().click();
    await expect.element(page.getByText('Second words.')).toBeInTheDocument();
    // #then the new page is not fading in: the dust dissolves over a page already there
    expect(getComputedStyle(container.querySelector('.sheet') as Element).opacity).toBe('1');
  });

  it('dissolves the old page into dust as it turns, and keeps still when motion is reduced', async () => {
    const dust = () => document.querySelectorAll('canvas.stardust').length;
    // #given a book that moves
    const moving = await open(null, false);
    // #when it turns
    await next().click();
    // #then dust drifts up from the old page, and is gone in well under a second
    await expect.poll(dust).toBe(1);
    await expect.poll(dust, { timeout: 2000 }).toBe(0);
    moving.unmount();
    // #and a still book turns with no dust at all
    await open(null, true);
    await next().click();
    await expect.element(page.getByText('Second words.')).toBeVisible();
    expect(dust()).toBe(0);
  });

  it("draws a page's figure above its heading, but reads it after, so focus on the heading never skips it", async () => {
    // #given a book whose pages open with a figure, such as the question asked
    const figure = createRawSnippet(() => ({
      render: () => '<figure data-test-figure><blockquote>Why?</blockquote></figure>',
    }));
    const { container } = await render(ReadingBook, {
      title: 'The one who starts',
      sub: 'A gentle reading.',
      pages: BOOK.pages,
      last,
      figure,
      facts: new Map(),
      place: () => 'link' as const,
      href: (id: string) => id,
      still: true,
    });
    const heading = container.querySelector('h1') as Element;
    const drawn = container.querySelector('[data-test-figure]') as Element;
    // #then it comes after the heading in reading order, and stands above it on the page
    expect(heading.compareDocumentPosition(drawn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(drawn.getBoundingClientRect().top).toBeLessThan(heading.getBoundingClientRect().top);
  });

  it('turns to the next page and back, moving focus to the page heading', async () => {
    // #given the first page
    await open();
    // #when the next page is asked for
    await next().click();
    // #then its heading has focus, and turning back returns
    await expect.element(page.getByRole('heading', { level: 2, name: 'Your gifts' })).toHaveFocus();
    await expect.element(page.getByText('Second words.')).toBeVisible();
    await back().click();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The one who starts' })).toHaveFocus();
  });

  it('ends on then and now, drawn by its last page', async () => {
    await open();
    await next().click();
    await next().click();
    await expect.element(page.getByRole('heading', { level: 2, name: 'Then and now' })).toBeVisible();
    await expect.element(page.getByText('The back matter.')).toBeVisible();
    expect(next().elements()).toHaveLength(0);
  });

  it('turns with the arrow keys, but not while typing', async () => {
    // #given the first page, and a field elsewhere on the page
    await open();
    const field = document.body.appendChild(document.createElement('input'));
    // #when the right arrow is pressed in the field, then outside it
    field.focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(page.getByText('1 of 3')).toBeVisible();
    field.remove();
    await userEvent.keyboard('{ArrowRight}');
    // #then only the second press turns the page
    await expect.element(page.getByText('2 of 3')).toBeVisible();
  });

  it('turns with a swipe of a finger', async () => {
    const { container } = await open();
    const leaf = container.querySelector('.leaf');
    const at = (type: string, x: number) =>
      leaf?.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', clientX: x, clientY: 200, bubbles: true }));
    at('pointerdown', 300);
    at('pointerup', 180);
    await expect.element(page.getByText('2 of 3')).toBeVisible();
  });

  it('never turns with a swipe across a globe on the page, which turns the Earth', async () => {
    // #given a page whose figure keeps its own drags
    const { container } = await open();
    const globe = document.createElement('div');
    globe.dataset['ownDrag'] = '';
    container.querySelector('.leaf')?.append(globe);
    const at = (type: string, x: number) =>
      globe.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', clientX: x, clientY: 200, bubbles: true }));
    // #when a finger is drawn across it
    at('pointerdown', 300);
    at('pointerup', 100);
    // #then the page stays
    await new Promise((resolve) => setTimeout(resolve, 100));
    await expect.element(page.getByText('1 of 3')).toBeVisible();
  });

  it('keeps a sideways drag for turning, and leaves scrolling and zoom to the browser', async () => {
    // #given the book
    const { container } = await open();
    // #when a finger drags across it, the browser must not claim the drag, or the page never hears it end
    const leaf = container.querySelector('.leaf');
    // #then only vertical panning and pinch zoom stay the browser's
    expect(leaf && getComputedStyle(leaf).touchAction).toBe('pan-y pinch-zoom');
  });

  it('shows a note under the first page title when there is one', async () => {
    await open('Kept on this device.');
    await expect.element(page.getByText('Kept on this device.')).toBeVisible();
  });

  it("turns on past Then and now to one more page when the book has one, as the reading's questions are", async () => {
    // #given the book with a page after its back matter
    const after = createRawSnippet(() => ({ render: () => '<p>The questions page.</p>' }));
    await render(ReadingBook, {
      title: 'The one who starts',
      sub: 'A line.',
      pages: BOOK.pages,
      last,
      after: { title: 'Your questions', render: after },
      facts: new Map(),
      place: () => 'link' as const,
      href: (id: string) => id,
      still: true,
      page: 3,
    });
    // #then it is the book's fourth and last page, after Then and now
    await expect.element(page.getByRole('heading', { level: 2, name: 'Your questions' })).toBeVisible();
    await expect.element(page.getByText('The questions page.')).toBeVisible();
    await expect.element(page.getByText('4 of 4')).toBeVisible();
  });

  it('names its last page as it is given, as a remembered reading names About this reading', async () => {
    // #given a book whose last page is About this reading
    await render(ReadingBook, {
      title: 'The quiet clerk',
      sub: 'A reading of his birth moment.',
      pages: BOOK.pages,
      last,
      lastTitle: 'About this reading',
      facts: new Map(),
      place: () => 'here' as const,
      href: (id: string) => id,
      still: true,
    });
    // #when it is turned to its end
    await next().click();
    await expect.element(next()).toHaveAccessibleName('On to About this reading');
    await next().click();
    // #then the last page carries that title
    await expect.element(page.getByRole('heading', { level: 2, name: 'About this reading' })).toBeVisible();
  });

  it('puts a byline above the title and its own line under it, links and all', async () => {
    // #given a byline and a line under the title that carries a link
    const byline = createRawSnippet(() => ({ render: () => '<p class="byline">Lahiri Mahasaya</p>' }));
    const sub = createRawSnippet(() => ({
      render: () => '<p class="born">Born 1828 <a href="#date-note">reported</a></p>',
    }));
    const { container } = await render(ReadingBook, {
      title: 'The quiet clerk',
      byline,
      sub,
      pages: BOOK.pages,
      last,
      facts: new Map(),
      place: () => 'here' as const,
      href: (id: string) => id,
      still: true,
    });
    // #then the first page reads byline, title, line, in that order
    const order = [...container.querySelectorAll('.sheet > *')].map((n) => (n.tagName === 'H1' ? 'H1' : n.className));
    expect(order.slice(0, 3)).toEqual(['byline', 'H1', 'born']);
    await expect.element(page.getByRole('link', { name: 'reported' })).toHaveAttribute('href', '#date-note');
  });
});
