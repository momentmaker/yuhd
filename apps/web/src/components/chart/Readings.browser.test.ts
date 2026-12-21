import '../../styles/global.css';
import { createRawSnippet } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { chartFacts } from '../../lib/chart/facts';
import { bodyLinks, type SkyBody } from '../../lib/chart/links';
import { readingsFor, readingsTitle } from '../../lib/chart/readings';
import { EXACT } from '../../lib/chart/testing';
import BodyRow from './BodyRow.svelte';
import Readings from './Readings.svelte';

const facts = new Map(chartFacts(EXACT).flatMap((group) => group.facts.map((fact) => [fact.key, fact] as const)));
const links = bodyLinks(EXACT);
function props(body: SkyBody) {
  const link = links.find((l) => l.body === body);
  if (!link) throw new Error(`no link for ${body}`);
  return { title: readingsTitle(link), readings: readingsFor(EXACT, facts, link) };
}

describe('the three readings', () => {
  it('reads the selected body in three columns, each threaded to it when it has a reading', async () => {
    const { container } = await render(Readings, props('sun'));
    await expect.element(page.getByRole('heading', { name: 'The Sun, read three ways' })).toBeInTheDocument();
    expect([...container.querySelectorAll('h3')].map((h) => h.textContent)).toEqual([
      'Human Design',
      'Jyotish',
      'BaZi',
    ]);
    expect(container.querySelectorAll('[data-thread="reading"]')).toHaveLength(3);
    expect(container.querySelector('[lang="zh-Hans"]')?.textContent).toBe('戊子');
    for (const cite of container.querySelectorAll('.reading-cite'))
      expect(cite.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelectorAll('.reading-cite').length).toBeGreaterThan(0);
  });

  it('marks each reading’s sentence and citation line, so the threads part around them as around the chart’s words', async () => {
    const { container } = await render(Readings, props('sun'));
    expect({
      sentences: container.querySelectorAll('.r p[data-thread-part]').length,
      cites: container.querySelectorAll('.reading-cite[data-thread-part]').length,
    }).toEqual({ sentences: 3, cites: container.querySelectorAll('.reading-cite').length });
  });

  it('threads only the traditions that read the body', async () => {
    const { container } = await render(Readings, props('uranus'));
    expect(container.querySelectorAll('[data-thread="reading"]')).toHaveLength(1);
  });

  it('closes with the body row', async () => {
    const children = createRawSnippet(() => ({ render: () => '<div class="row-slot">bodies</div>' }));
    const { container } = await render(Readings, { ...props('sun'), children });
    expect(container.querySelector('.row-slot')).not.toBeNull();
  });
});

describe('the body row', () => {
  it('offers all thirteen bodies and marks the lit one', async () => {
    const onselect = vi.fn();
    await render(BodyRow, { links, selected: 'sun', onselect });
    await expect.element(page.getByRole('group', { name: 'Touch a body to light it' })).toBeVisible();
    await expect
      .element(page.getByRole('button', { name: 'Sun', exact: true }))
      .toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Moon', exact: true }).click();
    expect(onselect).toHaveBeenCalledWith('moon');
    expect(document.querySelectorAll('button')).toHaveLength(13);
  });

  it('moves its underline to a newly lit body about as fast as the readings swap', async () => {
    // #given the body row
    const { container } = await render(BodyRow, { links, selected: 'sun', onselect: vi.fn() });
    // #when a body's color and underline turn to Arc Light
    const body = container.querySelector('.body');
    if (!body) throw new Error('no body button');
    // #then they take 120 ms, not the quarter second that trailed the readings
    expect(getComputedStyle(body).transitionDuration).toBe('0.12s, 0.12s');
  });

  it('selects a body when keyboard focus lands on it', async () => {
    const onselect = vi.fn();
    await render(BodyRow, { links, selected: 'sun', onselect });
    const moon = page.getByRole('button', { name: 'Moon', exact: true }).element() as HTMLButtonElement;
    moon.focus();
    expect(onselect).toHaveBeenCalledWith('moon');
  });

  it('shows the site focus ring on a body reached by Tab', async () => {
    // Safari tabs past buttons unless the system setting is on, so the keyboard path is checked where Tab reaches them.
    if (server.browser === 'webkit') return;
    await render(BodyRow, { links, selected: 'sun', onselect: vi.fn() });
    await userEvent.tab();
    const first = document.activeElement;
    if (!(first instanceof HTMLButtonElement)) throw new Error('Tab did not reach a body button');
    expect(first.matches(':focus-visible')).toBe(true);
    const ring = getComputedStyle(first);
    expect(ring.outlineStyle).toBe('solid');
    expect(Number.parseFloat(ring.outlineWidth)).toBeGreaterThan(0);
  });

  it('scrolls a focused body into view when the row scrolls sideways', async () => {
    const onselect = vi.fn();
    const { container } = await render(BodyRow, { links, selected: 'sun', onselect });
    const row = container.querySelector<HTMLElement>('.bodies');
    if (!row) throw new Error('no body row');
    row.style.cssText = 'display:flex;flex-wrap:nowrap;overflow-x:auto;width:240px;';
    for (const button of row.querySelectorAll('button')) button.style.flex = 'none';
    const last = [...row.querySelectorAll('button')].at(-1);
    if (!last) throw new Error('no buttons');
    expect(row.scrollWidth).toBeGreaterThan(row.clientWidth);
    last.focus();
    const box = last.getBoundingClientRect();
    const frame = row.getBoundingClientRect();
    expect(box.left).toBeGreaterThanOrEqual(frame.left - 1);
    expect(box.right).toBeLessThanOrEqual(frame.right + 1);
  });
});
