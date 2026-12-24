import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Contents from './Contents.svelte';

async function open(onMenu = false, writing = false) {
  const calls = { turn: vi.fn(), open: vi.fn(), new: vi.fn() };
  await render(Contents, {
    pages: ['The core', 'Your gifts', 'Then and now'],
    current: 1,
    visited: new Set([0, 1]),
    earlier: [{ id: 'r2', date: 'November 2, 2026', what: 'straight talk · the masks', by: 'from a chat' }],
    onMenu,
    onturn: calls.turn,
    onopen: calls.open,
    onnew: calls.new,
    writing,
  });
  return calls;
}

describe("a reading's contents", () => {
  it('marks the page being read, and turns to another', async () => {
    const calls = await open();
    await expect.element(page.getByRole('button', { name: 'Your gifts' })).toHaveAttribute('aria-current', 'page');
    await page.getByRole('button', { name: 'Then and now' }).click();
    expect(calls.turn).toHaveBeenCalledWith(2);
  });

  it('opens an earlier reading, and a new one', async () => {
    const calls = await open();
    await page.getByRole('button', { name: /^November 2, 2026/ }).click();
    await page.getByRole('button', { name: 'A new reading' }).click();
    expect([calls.open.mock.calls, calls.new.mock.calls.length]).toEqual([[['r2']], 1]);
  });

  it('keeps earlier readings within reach on a phone, by their dates', async () => {
    await page.viewport(390, 844);
    await open();
    const earlier = page.getByRole('button', { name: /^November 2, 2026/ });
    await expect.element(earlier).toBeVisible();
    // Only the date shows, but the button still names what the reading read.
    await expect.element(earlier).toHaveAccessibleName(/straight talk · the masks/);
  });

  it('opens nothing else while a reading is written: A new reading and the earlier readings wait', async () => {
    // #given a reading being written
    const calls = await open(false, true);
    // #when the visitor presses A new reading and an earlier reading (Playwright won't press a button that waits)
    for (const entry of [
      page.getByRole('button', { name: 'A new reading' }),
      page.getByRole('button', { name: /^November 2, 2026/ }),
    ]) {
      (entry.element() as HTMLButtonElement).click();
    }
    // #then neither opens anything under the writing, and both say they wait
    const waiting = [...document.querySelectorAll('.contents .new, .contents .earlier button')].map((b) =>
      b.getAttribute('aria-disabled'),
    );
    expect([calls.open.mock.calls.length, calls.new.mock.calls.length, waiting]).toEqual([0, 0, ['true', 'true']]);
  });

  it("sets the pages still to be written in dimmed roman, as the comp does, never in the voice's italic", async () => {
    await render(Contents, {
      pages: ['The core'],
      coming: ['Your gifts'],
      current: 0,
      visited: new Set([0]),
      earlier: [],
      onMenu: false,
      onturn: vi.fn(),
      onopen: vi.fn(),
      onnew: vi.fn(),
    });
    const ink4 = document.createElement('i');
    ink4.style.color = 'var(--ink-4)';
    document.body.append(ink4);
    const style = getComputedStyle(document.querySelector('.contents .unwritten') as Element);
    expect([style.fontStyle, style.color]).toEqual(['normal', getComputedStyle(ink4).color]);
  });

  it('marks a new reading as the place while the menu is open', async () => {
    await open(true);
    await expect.element(page.getByRole('button', { name: 'A new reading' })).toHaveAttribute('aria-current', 'page');
    await expect.element(page.getByRole('button', { name: 'Your gifts' })).not.toHaveAttribute('aria-current');
  });

  it('lists the pages still to be written, dimmed, with nothing to turn to', async () => {
    // #given a reading being written: its first page in, two more asked for
    await render(Contents, {
      pages: ['The core'],
      coming: ['Your gifts', 'The year ahead'],
      current: 0,
      visited: new Set([0]),
      earlier: [],
      onMenu: false,
      onturn: vi.fn(),
      onopen: vi.fn(),
      onnew: vi.fn(),
    });
    // #then the coming pages are listed as text, not buttons, and say they are still being written
    expect([
      page.getByRole('button', { name: 'Your gifts' }).elements().length,
      document.querySelector('.unwritten')?.textContent,
    ]).toEqual([0, 'Your gifts, still to be written']);
  });

  it('leads with a way back, in place of A new reading, for a reading no one can add to', async () => {
    // #given a master's reading: no new reading, no earlier ones, the way back to the index
    await render(Contents, {
      pages: ['The core', 'His gifts', 'About this reading'],
      current: 0,
      visited: new Set([0]),
      earlier: [],
      onMenu: false,
      onturn: () => {},
      onopen: () => {},
      onnew: () => {},
      back: { href: '/saints-and-sages', label: 'Saints & Sages' },
    });
    // #then the way back leads, and there is no new reading to make
    await expect
      .element(page.getByRole('link', { name: 'Saints & Sages' }))
      .toHaveAttribute('href', '/saints-and-sages');
    expect(page.getByRole('button', { name: 'A new reading' }).elements()).toHaveLength(0);
  });
});
