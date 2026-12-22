import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import BackMatter from './BackMatter.svelte';

async function open(over: { copyText?: () => Promise<boolean>; prompt?: string | null } = {}) {
  const calls = { print: vi.fn(), delete: vi.fn(async () => {}) };
  await render(BackMatter, {
    chapter: 'Its chapter still holds: Jupiter, and within it Mars, until March 14, 2027.',
    colophon: 'Written in a chat from yuhd’s prompt, version 1.',
    prompt: over.prompt === undefined ? '# A reading of one birth moment' : over.prompt,
    onprint: calls.print,
    copyText: over.copyText ?? (async () => true),
    ondelete: calls.delete,
  });
  return calls;
}

describe("a reading's last page", () => {
  it('says how its chapter stands and how it was made, and prints the keepsake', async () => {
    const calls = await open();
    await expect.element(page.getByText(/^Its chapter still holds/)).toBeVisible();
    await expect.element(page.getByText(/^Written in a chat/)).toBeVisible();
    await page.getByRole('button', { name: 'Print the keepsake' }).click();
    expect(calls.print).toHaveBeenCalledTimes(1);
  });

  it('sets its lines as plain words, never underlined as if they were links', async () => {
    // #given the site's own `.back` rule, which underlines the home page's back button
    await open();
    const chapter = page.getByText(/^Its chapter still holds/).element();
    // #then nothing around the chapter's line underlines it
    const underlined = (node: Element | null): boolean =>
      node !== null &&
      (getComputedStyle(node).textDecorationLine.includes('underline') || underlined(node.parentElement));
    expect(underlined(chapter)).toBe(false);
  });

  it("copies the text, and says so plainly when the browser won't", async () => {
    await open({ copyText: async () => false });
    await page.getByRole('button', { name: 'Copy the text' }).click();
    await expect.element(page.getByRole('status')).toMatchTextContent("This browser didn't let the page copy.");
  });

  it('shows the prompt it answers, and hides it again', async () => {
    await open();
    const toggle = page.getByRole('button', { name: 'Show the prompt' });
    await toggle.click();
    await expect
      .element(page.getByLabelText('The prompt this reading answers'))
      .toHaveValue('# A reading of one birth moment');
    await page.getByRole('button', { name: 'Hide the prompt' }).click();
    await expect.element(page.getByLabelText('The prompt this reading answers')).not.toBeInTheDocument();
  });

  it('offers no prompt for a reading pasted without one', async () => {
    await open({ prompt: null });
    await expect.element(page.getByRole('button', { name: 'Show the prompt' })).not.toBeInTheDocument();
  });

  it('asks once before deleting, and keeps the reading if asked to', async () => {
    // #given the last page
    const calls = await open();
    // #when delete is pressed, then kept
    await page.getByRole('button', { name: 'Delete this reading' }).click();
    await expect.element(page.getByRole('button', { name: 'Keep it' })).toHaveFocus();
    await page.getByRole('button', { name: 'Keep it' }).click();
    // #then nothing is deleted until the question is answered yes
    expect(calls.delete).not.toHaveBeenCalled();
    await page.getByRole('button', { name: 'Delete this reading' }).click();
    await page.getByRole('button', { name: 'Yes, delete this reading' }).click();
    expect(calls.delete).toHaveBeenCalledTimes(1);
  });
});
