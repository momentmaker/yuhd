import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Contents from './Contents.svelte';

async function open(onMenu = false) {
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

  it('marks a new reading as the place while the menu is open', async () => {
    await open(true);
    await expect.element(page.getByRole('button', { name: 'A new reading' })).toHaveAttribute('aria-current', 'page');
    await expect.element(page.getByRole('button', { name: 'Your gifts' })).not.toHaveAttribute('aria-current');
  });
});
