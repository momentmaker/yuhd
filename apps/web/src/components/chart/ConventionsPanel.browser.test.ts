import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT } from '../../lib/chart/testing';
import ConventionsPanel from './ConventionsPanel.svelte';

describe('the conventions panel', () => {
  it('is a heading whose button opens and closes the conventions, and says which it is', async () => {
    // #given the closed panel, read by its heading
    await render(ConventionsPanel, { envelope: EXACT, busy: false, status: '', onchoose: () => {} });
    const toggle = page.getByRole('heading', { level: 2 }).getByRole('button', { name: /^Conventions/ });
    const states = [toggle.element().getAttribute('aria-expanded')];
    // #when a practitioner opens it, then closes it
    await toggle.click();
    states.push(toggle.element().getAttribute('aria-expanded'));
    await toggle.click();
    states.push(toggle.element().getAttribute('aria-expanded'));
    // #then the heading's button said so each time
    expect(states).toEqual(['false', 'true', 'false']);
  });

  it('is closed until a practitioner opens it, then lists the six conventions with the current ones chosen', async () => {
    const { container } = await render(ConventionsPanel, {
      envelope: EXACT,
      busy: false,
      status: '',
      onchoose: () => {},
    });
    const panel = container.querySelector('.conventions-panel');
    expect(panel?.checkVisibility()).toBe(false);
    await page.getByText('Conventions', { exact: true }).click();
    expect(panel?.checkVisibility()).toBe(true);
    expect([...container.querySelectorAll('legend')].map((l) => l.textContent?.trim())).toEqual([
      'Ayanamsa Jyotish',
      'Node Jyotish',
      'Dasha year Jyotish',
      'Node Human Design',
      'Day begins BaZi',
      'Luck pillar start BaZi',
    ]);
    await expect.element(page.getByRole('radio', { name: 'Lahiri default' })).toBeChecked();
  });

  it('hands over the chosen option with its typed value', async () => {
    const onchoose = vi.fn();
    await render(ConventionsPanel, { envelope: EXACT, busy: false, status: '', open: true, onchoose });
    await page.getByText('Julian year (365.25 days)').click();
    expect(onchoose).toHaveBeenCalledWith('jyotish', 'dashaYearDays', 365.25);
    expect(typeof onchoose.mock.calls[0]?.[2]).toBe('number');
  });

  it('names every option by its own label and groups the radios per convention', async () => {
    const { container } = await render(ConventionsPanel, {
      envelope: EXACT,
      busy: false,
      status: '',
      open: true,
      onchoose: () => {},
    });
    const radios = [...container.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
    const groups = new Set(radios.map((r) => r.name));
    expect(groups.size).toBe(6);
    expect(radios.every((r) => r.labels?.length === 1)).toBe(true);
  });

  it("keeps keyboard focus in the group while it recomputes and shows only the chart's own choice afterward", async () => {
    const onchoose = vi.fn();
    const { container, rerender } = await render(ConventionsPanel, {
      envelope: EXACT,
      busy: false,
      status: '',
      open: true,
      onchoose,
    });
    const group = (): HTMLInputElement[] => [
      ...container.querySelectorAll<HTMLInputElement>('input[name$="jyotish-ayanamsa"]'),
    ];
    const current = group().find((r) => r.checked);
    expect(current).toBeDefined();
    current?.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(onchoose).toHaveBeenCalledTimes(1);

    await rerender({ busy: true });
    await userEvent.keyboard('{ArrowDown}');
    expect(onchoose).toHaveBeenCalledTimes(1);
    expect(group()).toContain(document.activeElement);
    expect(group().filter((r) => r.checked)).toEqual([current]);

    await rerender({ busy: false });
    expect(group().filter((r) => r.checked)).toEqual([current]);
  });

  it('says in its own status line what became of a change, where the practitioner made it', async () => {
    // #given the panel recomputing a change
    const { container, rerender } = await render(ConventionsPanel, {
      envelope: EXACT,
      busy: true,
      status: '',
      open: true,
      onchoose: () => {},
    });
    const line = container.querySelector('[role="status"]');
    // #when the change ends without being made
    await rerender({ busy: false, status: 'The chart engine stopped before it made that change. Choose again.' });
    // #then the same live region says so
    expect({ same: container.querySelector('[role="status"]') === line, said: line?.textContent }).toEqual({
      same: true,
      said: 'The chart engine stopped before it made that change. Choose again.',
    });
  });

  it('holds still while it recomputes', async () => {
    const { container } = await render(ConventionsPanel, {
      envelope: EXACT,
      busy: true,
      status: '',
      open: true,
      onchoose: () => {},
    });
    expect([...container.querySelectorAll('fieldset')].every((f) => f.getAttribute('aria-disabled') === 'true')).toBe(
      true,
    );
    expect([...container.querySelectorAll('input')].every((r) => !r.disabled)).toBe(true);
    await expect.element(page.getByRole('status')).toHaveTextContent('Recomputing your chart…');
  });
});
