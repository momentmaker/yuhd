import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EARTH, TOKYO, tokyoBelonging } from '../../lib/earth/testing';
import StrongLines from './StrongLines.svelte';

const lines = () => page.getByRole('list', { name: 'Your seven strong lines' });

describe('the seven lines in words', () => {
  it('lead with the ruling planet, and each can be chosen', async () => {
    const onchoose = vi.fn();
    await render(StrongLines, { belonging: tokyoBelonging(), selected: 'mercury', onchoose });
    const all = lines().getByRole('button');
    expect(all.elements()).toHaveLength(7);
    await expect.element(all.first()).toMatchTextContent(/^Mercury rising\s*your ruling planet/);
    await expect.element(all.first()).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(lines().getByRole('button', { name: /^Venus/ }));
    expect(onchoose).toHaveBeenLastCalledWith('venus');
  });

  it('give latitudes and no lines with no birth time, and offer no other lines', async () => {
    await render(StrongLines, { belonging: tokyoBelonging({ report: EARTH.day }), selected: null, onchoose: vi.fn() });
    await expect.element(lines().getByRole('button').first()).toMatchTextContent(/Passed straight over \d+°/);
    await expect.element(page.getByRole('checkbox', { name: 'Show every line' })).not.toBeInTheDocument();
    await expect.element(page.getByText(/one large city in twelve/)).not.toBeInTheDocument();
  });

  it('list a place once for a visitor who lives where they were born', async () => {
    const belonging = tokyoBelonging({ places: { home: TOKYO, wonder: [] } });
    await render(StrongLines, { belonging, selected: null, onchoose: vi.fn() });
    const places = page.getByRole('list', { name: 'Your places' }).getByRole('listitem');
    expect(places.elements().filter((item) => item.textContent?.startsWith('Tokyo'))).toHaveLength(1);
  });

  it('say where the rule comes from when asked', async () => {
    await render(StrongLines, { belonging: tokyoBelonging(), selected: null, onchoose: vi.fn() });
    await expect.element(page.getByText(/Brihat Parashara/)).not.toBeVisible();
    await userEvent.click(page.getByRole('button', { name: 'Where this comes from' }));
    await expect.element(page.getByText(/Brihat Parashara/)).toBeVisible();
  });
});
